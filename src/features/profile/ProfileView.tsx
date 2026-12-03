import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  Check,
  Cloud,
  Database,
  Download,
  Dumbbell,
  Laptop,
  LogOut,
  Moon,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Sun,
  Trash2,
  User,
  Utensils,
} from 'lucide-react';
import { generateId, useLifeTrack } from '@/context/LifeTrackContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import {
  DietaryPreference,
  FitnessGoal,
  GoalFocus,
  ScheduleType,
  StudySubject,
  ThemeMode,
  WorkoutExperience,
} from '@/types/domain';
import { getStorageBackendStatus, isSupabaseConfigured } from '@/services/storage/supabaseClient';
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

export const ProfileView: React.FC = () => {
  const {
    snapshot,
    updateProfile,
    themePreference,
    setThemePreference,
    setIsOnboardingOpen,
    exportData,
    resetAllData,
    syncState,
    supabaseUserEmail,
    signInWithSupabase,
    signUpWithSupabase,
    signOutSupabase,
  } = useLifeTrack();

  const { profile } = snapshot;
  const storageStatus = getStorageBackendStatus();

  // Form states synced with profile
  const [fullName, setFullName] = useState(profile.fullName);
  const [role, setRole] = useState(profile.role);
  const [age, setAge] = useState(profile.age !== null ? String(profile.age) : '');
  const [heightCm, setHeightCm] = useState(profile.heightCm !== null ? String(profile.heightCm) : '');
  const [weightKg, setWeightKg] = useState(profile.weightKg !== null ? String(profile.weightKg) : '');

  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoal | ''>(profile.fitnessGoal);
  const [workoutExperience, setWorkoutExperience] = useState<WorkoutExperience | ''>(
    profile.workoutExperience
  );
  const [availableEquipment, setAvailableEquipment] = useState<string[]>(profile.availableEquipment);
  const [customEquipment, setCustomEquipment] = useState('');

  const [dietaryPreference, setDietaryPreference] = useState<DietaryPreference | ''>(
    profile.dietaryPreference
  );
  const [foodAllergies, setFoodAllergies] = useState<string[]>(profile.foodAllergies);
  const [customAllergy, setCustomAllergy] = useState('');

  const [wakeTime, setWakeTime] = useState(profile.wakeTime);
  const [sleepTime, setSleepTime] = useState(profile.sleepTime);
  const [scheduleType, setScheduleType] = useState<ScheduleType | ''>(profile.collegeWorkSchedule.type);
  const [scheduleStart, setScheduleStart] = useState(profile.collegeWorkSchedule.startTime);
  const [scheduleEnd, setScheduleEnd] = useState(profile.collegeWorkSchedule.endTime);
  const [scheduleDays, setScheduleDays] = useState<string[]>(profile.collegeWorkSchedule.days);
  const [scheduleNotes, setScheduleNotes] = useState(profile.collegeWorkSchedule.notes);

  const [dailyStudyHours, setDailyStudyHours] = useState(
    profile.dailyStudyHours !== null ? String(profile.dailyStudyHours) : ''
  );
  const [subjects, setSubjects] = useState<StudySubject[]>(profile.subjects);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectGoal, setNewSubjectGoal] = useState('');
  const [primaryGoals, setPrimaryGoals] = useState<GoalFocus[]>(profile.primaryGoals);

  const [savedNotice, setSavedNotice] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Supabase auth states (when configured)
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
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
    setWakeTime(profile.wakeTime);
    setSleepTime(profile.sleepTime);
    setScheduleType(profile.collegeWorkSchedule.type);
    setScheduleStart(profile.collegeWorkSchedule.startTime);
    setScheduleEnd(profile.collegeWorkSchedule.endTime);
    setScheduleDays(profile.collegeWorkSchedule.days);
    setScheduleNotes(profile.collegeWorkSchedule.notes);
    setDailyStudyHours(profile.dailyStudyHours !== null ? String(profile.dailyStudyHours) : '');
    setSubjects(profile.subjects);
    setPrimaryGoals(profile.primaryGoals);
  }, [profile]);

  const toggleItem = (list: string[], value: string, setter: (next: string[]) => void) => {
    setter(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  };

  const addCustomTag = (
    raw: string,
    list: string[],
    setter: (next: string[]) => void,
    clear: () => void
  ) => {
    const clean = raw.trim();
    if (!clean) return;
    if (!list.some((item) => item.toLowerCase() === clean.toLowerCase())) {
      setter([...list, clean]);
    }
    clear();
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);

    if (!fullName.trim()) {
      setProfileError('Please enter your full name.');
      return;
    }

    const parsedAge = age ? Number(age) : null;
    if (parsedAge !== null && (!Number.isFinite(parsedAge) || parsedAge < 10 || parsedAge > 110)) {
      setProfileError('Age must be between 10 and 110 years.');
      return;
    }

    const parsedHeight = heightCm ? Number(heightCm) : null;
    if (
      parsedHeight !== null &&
      (!Number.isFinite(parsedHeight) || parsedHeight < 80 || parsedHeight > 250)
    ) {
      setProfileError('Height must be between 80 cm and 250 cm.');
      return;
    }

    const parsedWeight = weightKg ? Number(weightKg) : null;
    if (
      parsedWeight !== null &&
      (!Number.isFinite(parsedWeight) || parsedWeight < 25 || parsedWeight > 300)
    ) {
      setProfileError('Weight must be between 25 kg and 300 kg.');
      return;
    }

    const parsedStudy = dailyStudyHours ? Number(dailyStudyHours) : null;
    if (
      parsedStudy !== null &&
      (!Number.isFinite(parsedStudy) || parsedStudy < 0.5 || parsedStudy > 16)
    ) {
      setProfileError('Daily study target must be between 0.5 and 16 hours.');
      return;
    }

    await updateProfile({
      fullName: fullName.trim(),
      role: role.trim(),
      age: parsedAge,
      heightCm: parsedHeight,
      weightKg: parsedWeight,
      fitnessGoal,
      workoutExperience,
      availableEquipment,
      dietaryPreference,
      foodAllergies,
      wakeTime,
      sleepTime,
      collegeWorkSchedule: {
        type: scheduleType,
        startTime: scheduleStart,
        endTime: scheduleEnd,
        days: scheduleDays,
        notes: scheduleNotes.trim(),
      },
      dailyStudyHours: parsedStudy,
      dailyFocusHours: parsedStudy ?? profile.dailyFocusHours,
      subjects,
      primaryGoals,
      onboardingCompleted: Boolean(fullName.trim()),
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleSupabaseAuth = async (mode: 'signin' | 'signup') => {
    setAuthError(null);
    setAuthNotice(null);
    const cleanEmail = authEmail.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthError('Please enter a valid email address.');
      return;
    }
    if (authPassword.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }

    setAuthBusy(true);
    if (mode === 'signin') {
      const err = await signInWithSupabase(cleanEmail, authPassword);
      setAuthBusy(false);
      if (err) setAuthError(err);
    } else {
      const res = await signUpWithSupabase(cleanEmail, authPassword);
      setAuthBusy(false);
      if (res.error) setAuthError(res.error);
      else if (res.notice) setAuthNotice(res.notice);
    }
  };

  const bmiValue = calculateBmi(Number(heightCm) || null, Number(weightKg) || null);
  const sleepDuration = calculateSleepDurationHours(sleepTime, wakeTime);

  const themeOptions: { value: ThemeMode; label: string; icon: React.ReactNode }[] = [
    { value: 'light', label: 'Light', icon: <Sun className="w-4 h-4" /> },
    { value: 'dark', label: 'Dark', icon: <Moon className="w-4 h-4" /> },
    { value: 'system', label: 'System', icon: <Laptop className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Profile & Personalization Settings
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Update your health metrics, schedule, dietary needs, and academic targets anytime.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {savedNotice && (
            <Badge tone="emerald">
              <Check className="w-3 h-3" />
              {syncState === 'saved-cloud' ? 'Saved to Supabase & Local' : 'Saved to Database'}
            </Badge>
          )}
          <button
            type="button"
            onClick={() => setIsOnboardingOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
            Launch Guided Wizard
          </button>
        </div>
      </div>

      {profileError && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-4 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {profileError}
        </div>
      )}

      <form onSubmit={handleSave} className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Main Profile Sections */}
        <div className="xl:col-span-2 space-y-6">
          {/* Section 1: Personal Details */}
          <Card className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Personal Details & Body Metrics
                </h3>
              </div>
              {bmiValue !== null && <Badge tone="slate">BMI {bmiValue}</Badge>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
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
                  placeholder="e.g. Undergraduate Student, Software Engineer"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Age
                </label>
                <input
                  type="number"
                  min={10}
                  max={110}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="Years"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Height (cm)
                </label>
                <input
                  type="number"
                  min={80}
                  max={250}
                  step="0.5"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  placeholder="cm"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Weight (kg)
                </label>
                <input
                  type="number"
                  min={25}
                  max={300}
                  step="0.5"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="kg"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
              </div>
            </div>
          </Card>

          {/* Section 2: Fitness & Available Equipment */}
          <Card className="space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <Dumbbell className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Fitness Goals & Equipment
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Fitness Goal
                </label>
                <select
                  value={fitnessGoal}
                  onChange={(e) => setFitnessGoal(e.target.value as FitnessGoal | '')}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                >
                  <option value="">Select a fitness goal</option>
                  {FITNESS_GOALS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Workout Experience
                </label>
                <select
                  value={workoutExperience}
                  onChange={(e) => setWorkoutExperience(e.target.value as WorkoutExperience | '')}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                >
                  <option value="">Select experience level</option>
                  {WORKOUT_EXPERIENCE_LEVELS.map((lvl) => (
                    <option key={lvl.value} value={lvl.value}>
                      {lvl.value}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                Available Equipment
              </label>
              <div className="flex flex-wrap gap-2">
                {Array.from(new Set([...EQUIPMENT_PRESETS, ...availableEquipment])).map((eq) => {
                  const selected = availableEquipment.includes(eq);
                  return (
                    <button
                      key={eq}
                      type="button"
                      onClick={() => toggleItem(availableEquipment, eq, setAvailableEquipment)}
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
                  placeholder="Add custom equipment..."
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    addCustomTag(customEquipment, availableEquipment, setAvailableEquipment, () =>
                      setCustomEquipment('')
                    )
                  }
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Add
                </button>
              </div>
            </div>
          </Card>

          {/* Section 3: Dietary Preference & Food Allergies */}
          <Card className="space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <Utensils className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Dietary Preferences & Allergies
              </h3>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Dietary Preference
              </label>
              <select
                value={dietaryPreference}
                onChange={(e) => setDietaryPreference(e.target.value as DietaryPreference | '')}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
              >
                <option value="">Select dietary preference</option>
                {DIETARY_PREFERENCES.map((diet) => (
                  <option key={diet} value={diet}>
                    {diet}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                Food Allergies / Exclusions
              </label>
              <div className="flex flex-wrap gap-2">
                {Array.from(new Set([...ALLERGY_PRESETS, ...foodAllergies])).map((allergy) => {
                  const selected = foodAllergies.includes(allergy);
                  return (
                    <button
                      key={allergy}
                      type="button"
                      onClick={() => toggleItem(foodAllergies, allergy, setFoodAllergies)}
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
                  placeholder="Add custom allergy..."
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    addCustomTag(customAllergy, foodAllergies, setFoodAllergies, () =>
                      setCustomAllergy('')
                    )
                  }
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Add
                </button>
              </div>
            </div>
          </Card>

          {/* Section 4: Sleep & College/Work Schedule */}
          <Card className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Daily & College / Work Schedule
                </h3>
              </div>
              {sleepDuration !== null && (
                <Badge tone="sky">{sleepDuration} hrs sleep window</Badge>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Wake-up Time
                </label>
                <input
                  type="time"
                  value={wakeTime}
                  onChange={(e) => setWakeTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Sleep Time
                </label>
                <input
                  type="time"
                  value={sleepTime}
                  onChange={(e) => setSleepTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Schedule Type
                </label>
                <select
                  value={scheduleType}
                  onChange={(e) => setScheduleType(e.target.value as ScheduleType | '')}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                >
                  <option value="">Select schedule</option>
                  {SCHEDULE_TYPES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                      onClick={() => toggleItem(scheduleDays, day, setScheduleDays)}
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
                Schedule Notes
              </label>
              <input
                type="text"
                value={scheduleNotes}
                onChange={(e) => setScheduleNotes(e.target.value)}
                placeholder="Class timings, commute windows, or deep-work preferences..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
              />
            </div>
          </Card>

          {/* Section 5: Study Goals & Subjects */}
          <Card className="space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <BookOpen className="w-4 h-4 text-brand-600 dark:text-brand-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Study Target, Subjects & Learning Goals
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Daily Study Target (Hours)
                </label>
                <input
                  type="number"
                  min={0.5}
                  max={16}
                  step={0.5}
                  value={dailyStudyHours}
                  onChange={(e) => setDailyStudyHours(e.target.value)}
                  placeholder="e.g. 3.5"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Priority Pillars
                </label>
                <div className="flex flex-wrap gap-1.5">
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
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          selected
                            ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {goal}
                      </button>
                    );
                  })}
                </div>
              </div>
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
                  placeholder="Subject name"
                  className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={newSubjectGoal}
                  onChange={(e) => setNewSubjectGoal(e.target.value)}
                  placeholder="Specific learning goal"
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
                <ul className="mt-3 space-y-2">
                  {subjects.map((subj) => (
                    <li
                      key={subj.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {subj.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {subj.learningGoal}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSubjects((prev) => prev.filter((item) => item.id !== subj.id))
                        }
                        aria-label={`Remove ${subj.name}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 shadow-sm transition-colors"
              >
                <Save className="w-4 h-4" />
                Save All Profile Changes
              </button>
            </div>
          </Card>
        </div>

        {/* Right Sidebar: Theme, Database & Supabase Auth */}
        <div className="space-y-6">
          <Card>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Appearance</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Switch between light, dark, or system theme.
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {themeOptions.map((opt) => {
                const active = themePreference === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setThemePreference(opt.value)}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition-all ${
                      active
                        ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {opt.icon}
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Database & Sync</h3>
              <Badge tone={storageStatus.mode === 'supabase-ready' ? 'emerald' : 'slate'}>
                <Database className="w-3 h-3" />
                {storageStatus.label}
              </Badge>
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {storageStatus.details}
            </p>

            {/* Optional Supabase Account Sign-in when env vars exist */}
            {isSupabaseConfigured && (
              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                {supabaseUserEmail ? (
                  <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 p-3 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                      <Cloud className="w-3.5 h-3.5" />
                      <span className="truncate">{supabaseUserEmail}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void signOutSupabase()}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign out of Supabase
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Sign in to sync profile to Supabase
                    </p>
                    {authError && (
                      <p className="text-[11px] text-rose-600 dark:text-rose-400">{authError}</p>
                    )}
                    {authNotice && (
                      <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                        {authNotice}
                      </p>
                    )}
                    <input
                      type="email"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="Email address"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                    />
                    <input
                      type="password"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder="Password"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={() => void handleSupabaseAuth('signin')}
                        className="rounded-xl bg-brand-600 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                      >
                        Sign In
                      </button>
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={() => void handleSupabaseAuth('signup')}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60"
                      >
                        Create Account
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <p className="mt-3 text-[11px] text-slate-400 dark:text-slate-500">
              Schema migration: <code className="font-mono">supabase/schema.sql</code>
            </p>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={exportData}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Export Workspace JSON
              </button>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/30 px-4 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100/70 dark:hover:bg-rose-950/60 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Clear & Reset Workspace
                </button>
              ) : (
                <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 space-y-2">
                  <p className="text-xs font-medium text-rose-800 dark:text-rose-200">
                    Clear all saved profile, routine, and calendar data?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        resetAllData();
                        setConfirmReset(false);
                      }}
                      className="flex-1 rounded-lg bg-rose-600 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                    >
                      Confirm Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="flex-1 rounded-lg bg-white dark:bg-slate-800 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>
      </form>
    </div>
  );
};
