import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarClock,
  Check,
  Dumbbell,
  Plus,
  Sparkles,
  Trash2,
  User,
  Utensils,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { generateId, useLifeTrack } from '@/context/LifeTrackContext';
import {
  CollegeWorkSchedule,
  DietaryPreference,
  FitnessGoal,
  GoalFocus,
  ScheduleType,
  StudySubject,
  WorkoutExperience,
} from '@/types/domain';
import { calculateBmi, calculateSleepDurationHours } from '@/utils/date';
import {
  ALLERGY_PRESETS,
  DIETARY_PREFERENCES,
  EQUIPMENT_PRESETS,
  FITNESS_GOALS,
  PRIMARY_GOALS,
  SCHEDULE_TYPES,
  WEEKDAYS_SHORT,
  WORKOUT_EXPERIENCE_LEVELS,
} from './profileOptions';

const STEPS = [
  { id: 1, title: 'Personal', icon: User },
  { id: 2, title: 'Fitness', icon: Dumbbell },
  { id: 3, title: 'Nutrition', icon: Utensils },
  { id: 4, title: 'Schedule', icon: CalendarClock },
  { id: 5, title: 'Study', icon: BookOpen },
];

export const OnboardingModal: React.FC = () => {
  const { snapshot, isOnboardingOpen, setIsOnboardingOpen, completeOnboarding } = useLifeTrack();
  const { profile } = snapshot;

  const [step, setStep] = useState(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Step 1: Personal Details
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('');
  const [age, setAge] = useState<string>('');
  const [heightCm, setHeightCm] = useState<string>('');
  const [weightKg, setWeightKg] = useState<string>('');

  // Step 2: Fitness & Equipment
  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoal | ''>('');
  const [workoutExperience, setWorkoutExperience] = useState<WorkoutExperience | ''>('');
  const [availableEquipment, setAvailableEquipment] = useState<string[]>([]);
  const [customEquipment, setCustomEquipment] = useState('');

  // Step 3: Dietary Preferences & Allergies
  const [dietaryPreference, setDietaryPreference] = useState<DietaryPreference | ''>('');
  const [foodAllergies, setFoodAllergies] = useState<string[]>([]);
  const [customAllergy, setCustomAllergy] = useState('');

  // Step 4: Daily & College/Work Schedule
  const [wakeTime, setWakeTime] = useState('07:00');
  const [sleepTime, setSleepTime] = useState('23:00');
  const [scheduleType, setScheduleType] = useState<ScheduleType | ''>('');
  const [scheduleStart, setScheduleStart] = useState('09:00');
  const [scheduleEnd, setScheduleEnd] = useState('17:00');
  const [scheduleDays, setScheduleDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const [scheduleNotes, setScheduleNotes] = useState('');

  // Step 5: Study Goals & Subjects
  const [dailyStudyHours, setDailyStudyHours] = useState<string>('');
  const [subjects, setSubjects] = useState<StudySubject[]>([]);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectGoal, setNewSubjectGoal] = useState('');
  const [primaryGoals, setPrimaryGoals] = useState<GoalFocus[]>([]);

  useEffect(() => {
    if (!isOnboardingOpen) return;
    setStep(1);
    setErrorMsg(null);
    setFullName(profile.fullName);
    setRole(profile.role);
    setAge(profile.age !== null ? String(profile.age) : '');
    setHeightCm(profile.heightCm !== null ? String(profile.heightCm) : '');
    setWeightKg(profile.weightKg !== null ? String(profile.weightKg) : '');
    setFitnessGoal(profile.fitnessGoal);
    setWorkoutExperience(profile.workoutExperience);
    setAvailableEquipment(profile.availableEquipment);
    setDietaryPreference(profile.dietaryPreference);
    setFoodAllergies(profile.foodAllergies);
    setWakeTime(profile.wakeTime || '07:00');
    setSleepTime(profile.sleepTime || '23:00');
    setScheduleType(profile.collegeWorkSchedule.type);
    setScheduleStart(profile.collegeWorkSchedule.startTime || '09:00');
    setScheduleEnd(profile.collegeWorkSchedule.endTime || '17:00');
    setScheduleDays(profile.collegeWorkSchedule.days);
    setScheduleNotes(profile.collegeWorkSchedule.notes);
    setDailyStudyHours(profile.dailyStudyHours !== null ? String(profile.dailyStudyHours) : '');
    setSubjects(profile.subjects);
    setPrimaryGoals(profile.primaryGoals);
  }, [isOnboardingOpen, profile]);

  const toggleArrayValue = (arr: string[], value: string, setter: (next: string[]) => void) => {
    setter(arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value]);
  };

  const addCustomItem = (
    raw: string,
    list: string[],
    setter: (next: string[]) => void,
    clearInput: () => void
  ) => {
    const clean = raw.trim();
    if (!clean) return;
    if (!list.some((item) => item.toLowerCase() === clean.toLowerCase())) {
      setter([...list, clean]);
    }
    clearInput();
  };

  const handleAddSubject = () => {
    const name = newSubjectName.trim();
    if (!name) return;
    setSubjects((prev) => [
      ...prev,
      {
        id: generateId('subj'),
        name,
        learningGoal: newSubjectGoal.trim() || 'Build mastery',
      },
    ]);
    setNewSubjectName('');
    setNewSubjectGoal('');
  };

  const validateStep = (currentStep: number): boolean => {
    setErrorMsg(null);
    if (currentStep === 1) {
      if (!fullName.trim()) {
        setErrorMsg('Please enter your name.');
        return false;
      }
      const parsedAge = Number(age);
      if (!age || Number.isNaN(parsedAge) || parsedAge < 10 || parsedAge > 110) {
        setErrorMsg('Please enter a valid age (10–110).');
        return false;
      }
      const parsedHeight = Number(heightCm);
      if (!heightCm || Number.isNaN(parsedHeight) || parsedHeight < 80 || parsedHeight > 250) {
        setErrorMsg('Please enter your height in cm (80–250).');
        return false;
      }
      const parsedWeight = Number(weightKg);
      if (!weightKg || Number.isNaN(parsedWeight) || parsedWeight < 25 || parsedWeight > 300) {
        setErrorMsg('Please enter your weight in kg (25–300).');
        return false;
      }
    }
    if (currentStep === 2) {
      if (!fitnessGoal) {
        setErrorMsg('Please select a fitness goal.');
        return false;
      }
      if (!workoutExperience) {
        setErrorMsg('Please select your workout experience level.');
        return false;
      }
    }
    if (currentStep === 3) {
      if (!dietaryPreference) {
        setErrorMsg('Please select your dietary preference.');
        return false;
      }
    }
    if (currentStep === 4) {
      if (!scheduleType) {
        setErrorMsg('Please select your college or work schedule type.');
        return false;
      }
    }
    if (currentStep === 5) {
      const parsedStudy = Number(dailyStudyHours);
      if (!dailyStudyHours || Number.isNaN(parsedStudy) || parsedStudy < 0.5 || parsedStudy > 16) {
        setErrorMsg('Please enter your daily study target (0.5–16 hours).');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(STEPS.length, s + 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep(5)) return;

    const collegeWorkSchedule: CollegeWorkSchedule = {
      type: scheduleType,
      startTime: scheduleStart,
      endTime: scheduleEnd,
      days: scheduleDays,
      notes: scheduleNotes.trim(),
    };

    const parsedStudy = Number(dailyStudyHours);

    await completeOnboarding({
      fullName: fullName.trim(),
      role: role.trim() || scheduleType || 'Personal Workspace',
      age: Number(age),
      heightCm: Number(heightCm),
      weightKg: Number(weightKg),
      fitnessGoal,
      workoutExperience,
      availableEquipment,
      dietaryPreference,
      foodAllergies,
      wakeTime,
      sleepTime,
      collegeWorkSchedule,
      dailyStudyHours: parsedStudy,
      dailyFocusHours: parsedStudy,
      subjects,
      primaryGoals,
    });
  };

  const bmiPreview = calculateBmi(Number(heightCm) || null, Number(weightKg) || null);
  const sleepPreview = calculateSleepDurationHours(sleepTime, wakeTime);

  return (
    <Modal
      open={isOnboardingOpen}
      onClose={() => setIsOnboardingOpen(false)}
      title="Personalize LifeTrack AI"
      subtitle={`Step ${step} of ${STEPS.length} — Your profile powers your dashboard and upcoming modules.`}
      maxWidthClass="max-w-2xl"
    >
      {/* Stepper */}
      <div className="mb-6">
        <div className="grid grid-cols-5 gap-2">
          {STEPS.map((s) => {
            const Icon = s.icon;
            const isActive = s.id === step;
            const isDone = s.id < step;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  if (s.id < step) {
                    setErrorMsg(null);
                    setStep(s.id);
                  }
                }}
                className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-center transition-all ${
                  isActive
                    ? 'border-brand-500 bg-brand-50/80 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                    : isDone
                    ? 'border-emerald-200 bg-emerald-50/60 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300 cursor-pointer'
                    : 'border-slate-200/80 dark:border-slate-800 text-slate-400 dark:text-slate-500 cursor-default'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[11px] font-semibold truncate w-full">{s.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* STEP 1: Personal Details */}
        {step === 1 && (
          <div className="space-y-4 animate-view-enter">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Role / Track
                </label>
                <input
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="e.g. CS Student, Product Designer"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Age *
                </label>
                <input
                  type="number"
                  min={10}
                  max={110}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="e.g. 22"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Height (cm) *
                </label>
                <input
                  type="number"
                  min={80}
                  max={250}
                  step="0.5"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  placeholder="e.g. 175"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Weight (kg) *
                </label>
                <input
                  type="number"
                  min={25}
                  max={300}
                  step="0.5"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="e.g. 70"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
              </div>
            </div>

            {bmiPreview !== null && (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                Computed BMI baseline: <span className="font-bold text-slate-900 dark:text-white">{bmiPreview}</span>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: Fitness & Equipment */}
        {step === 2 && (
          <div className="space-y-4 animate-view-enter">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                Primary Fitness Goal *
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {FITNESS_GOALS.map((goal) => {
                  const selected = fitnessGoal === goal;
                  return (
                    <button
                      key={goal}
                      type="button"
                      onClick={() => setFitnessGoal(goal)}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-semibold text-left transition-all ${
                        selected
                          ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {goal}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                Workout Experience *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {WORKOUT_EXPERIENCE_LEVELS.map((lvl) => {
                  const selected = workoutExperience === lvl.value;
                  return (
                    <button
                      key={lvl.value}
                      type="button"
                      onClick={() => setWorkoutExperience(lvl.value)}
                      className={`rounded-xl border p-3 text-left transition-all ${
                        selected
                          ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <p className="text-xs font-bold">{lvl.value}</p>
                      <p className="mt-1 text-[11px] opacity-80 leading-snug">{lvl.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                Available Workout Equipment
              </label>
              <div className="flex flex-wrap gap-2">
                {Array.from(new Set([...EQUIPMENT_PRESETS, ...availableEquipment])).map((eq) => {
                  const selected = availableEquipment.includes(eq);
                  return (
                    <button
                      key={eq}
                      type="button"
                      onClick={() =>
                        toggleArrayValue(availableEquipment, eq, setAvailableEquipment)
                      }
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all ${
                        selected
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3" />}
                      {eq}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  value={customEquipment}
                  onChange={(e) => setCustomEquipment(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomItem(customEquipment, availableEquipment, setAvailableEquipment, () =>
                        setCustomEquipment('')
                      );
                    }
                  }}
                  placeholder="Add other equipment (e.g. Stationary Bike)"
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    addCustomItem(customEquipment, availableEquipment, setAvailableEquipment, () =>
                      setCustomEquipment('')
                    )
                  }
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: Dietary Preferences & Food Allergies */}
        {step === 3 && (
          <div className="space-y-4 animate-view-enter">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                Dietary Preference *
              </label>
              <div className="grid grid-cols-2 gap-2">
                {DIETARY_PREFERENCES.map((diet) => {
                  const selected = dietaryPreference === diet;
                  return (
                    <button
                      key={diet}
                      type="button"
                      onClick={() => setDietaryPreference(diet)}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-semibold text-left transition-all ${
                        selected
                          ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {diet}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Food Allergies / Intolerances
                </label>
                {foodAllergies.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setFoodAllergies([])}
                    className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                  >
                    Clear (None)
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {Array.from(new Set([...ALLERGY_PRESETS, ...foodAllergies])).map((allergy) => {
                  const selected = foodAllergies.includes(allergy);
                  return (
                    <button
                      key={allergy}
                      type="button"
                      onClick={() => toggleArrayValue(foodAllergies, allergy, setFoodAllergies)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all ${
                        selected
                          ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3" />}
                      {allergy}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  value={customAllergy}
                  onChange={(e) => setCustomAllergy(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomItem(customAllergy, foodAllergies, setFoodAllergies, () =>
                        setCustomAllergy('')
                      );
                    }
                  }}
                  placeholder="Add custom allergy (e.g. Mustard)"
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    addCustomItem(customAllergy, foodAllergies, setFoodAllergies, () =>
                      setCustomAllergy('')
                    )
                  }
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: Daily & College/Work Schedule */}
        {step === 4 && (
          <div className="space-y-4 animate-view-enter">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Wake-up Time *
                </label>
                <input
                  type="time"
                  value={wakeTime}
                  onChange={(e) => setWakeTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Sleep Time *
                </label>
                <input
                  type="time"
                  value={sleepTime}
                  onChange={(e) => setSleepTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
              </div>
            </div>

            {sleepPreview !== null && (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 px-4 py-2 text-xs text-slate-600 dark:text-slate-300">
                Planned sleep window:{' '}
                <span className="font-bold text-slate-900 dark:text-white">{sleepPreview} hrs/night</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                College or Work Schedule *
              </label>
              <div className="grid grid-cols-2 gap-2">
                {SCHEDULE_TYPES.map((st) => {
                  const selected = scheduleType === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setScheduleType(st)}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-semibold text-left transition-all ${
                        selected
                          ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Core Hours Start
                </label>
                <input
                  type="time"
                  value={scheduleStart}
                  onChange={(e) => setScheduleStart(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Core Hours End
                </label>
                <input
                  type="time"
                  value={scheduleEnd}
                  onChange={(e) => setScheduleEnd(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                Active Days
              </label>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS_SHORT.map((day) => {
                  const selected = scheduleDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleArrayValue(scheduleDays, day, setScheduleDays)}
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

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Schedule Notes (Optional)
              </label>
              <input
                type="text"
                value={scheduleNotes}
                onChange={(e) => setScheduleNotes(e.target.value)}
                placeholder="e.g. Lab on Tue/Thu afternoons, commute 30 min"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* STEP 5: Study Goals & Subjects */}
        {step === 5 && (
          <div className="space-y-4 animate-view-enter">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Daily Study Target (Hours / Day) *
              </label>
              <input
                type="number"
                min={0.5}
                max={16}
                step={0.5}
                value={dailyStudyHours}
                onChange={(e) => setDailyStudyHours(e.target.value)}
                placeholder="e.g. 3.5"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Subjects & Learning Goals
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                <input
                  type="text"
                  value={newSubjectName}
                  onChange={(e) => setNewSubjectName(e.target.value)}
                  placeholder="Subject (e.g. Linear Algebra)"
                  className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={newSubjectGoal}
                  onChange={(e) => setNewSubjectGoal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSubject();
                    }
                  }}
                  placeholder="Learning goal (e.g. Master eigenvalues)"
                  className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddSubject}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 dark:bg-brand-600 px-3 py-2 text-xs font-semibold text-white hover:opacity-90"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>

              {subjects.length > 0 && (
                <ul className="mt-2.5 space-y-1.5 max-h-36 overflow-y-auto">
                  {subjects.map((subj) => (
                    <li
                      key={subj.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {subj.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {subj.learningGoal}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSubjects((prev) => prev.filter((item) => item.id !== subj.id))
                        }
                        aria-label={`Remove ${subj.name}`}
                        className="rounded-lg p-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                Priority Focus Areas
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {PRIMARY_GOALS.map((goal) => {
                  const selected = primaryGoals.includes(goal);
                  return (
                    <button
                      key={goal}
                      type="button"
                      onClick={() =>
                        setPrimaryGoals((prev) =>
                          prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal]
                        )
                      }
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-medium text-left transition-all ${
                        selected
                          ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="truncate">{goal}</span>
                      {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Footer Controls */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setStep((s) => Math.max(1, s - 1));
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsOnboardingOpen(false)}
              className="rounded-xl px-3 py-2 text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
            >
              Setup later
            </button>
          )}

          {step < STEPS.length ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 shadow-sm transition-colors"
            >
              Continue
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 shadow-sm transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              Save Profile & Launch
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
};
