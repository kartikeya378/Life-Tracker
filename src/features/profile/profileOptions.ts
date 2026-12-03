import {
  DietaryPreference,
  FitnessGoal,
  GoalFocus,
  ScheduleType,
  WorkoutExperience,
} from '@/types/domain';

export const FITNESS_GOALS: FitnessGoal[] = [
  'Lose Fat',
  'Build Muscle',
  'Strength & Conditioning',
  'Improve Endurance',
  'Flexibility & Mobility',
  'General Wellness',
];

export const WORKOUT_EXPERIENCE_LEVELS: {
  value: WorkoutExperience;
  description: string;
}[] = [
  { value: 'Beginner', description: '0–6 months or getting back into regular workouts' },
  { value: 'Intermediate', description: '6+ months of consistent training 3–4x/week' },
  { value: 'Advanced', description: '2+ years of structured training & progression' },
];

export const EQUIPMENT_PRESETS: string[] = [
  'Bodyweight Only',
  'Dumbbells',
  'Resistance Bands',
  'Yoga Mat',
  'Pull-up Bar',
  'Kettlebell',
  'Jump Rope',
  'Adjustable Bench',
  'Gym Access',
];

export const DIETARY_PREFERENCES: DietaryPreference[] = [
  'Balanced / No Restriction',
  'Vegetarian',
  'Vegan',
  'Eggetarian',
  'Pescatarian',
  'High-Protein',
  'Keto / Low-Carb',
  'Mediterranean',
];

export const ALLERGY_PRESETS: string[] = [
  'Peanuts',
  'Tree Nuts',
  'Dairy / Lactose',
  'Gluten / Wheat',
  'Soy',
  'Eggs',
  'Shellfish',
  'Fish',
  'Sesame',
];

export const SCHEDULE_TYPES: ScheduleType[] = [
  'College / University',
  'Full-Time Work',
  'Part-Time / Shift',
  'Self-Paced / Flexible',
];

export const WEEKDAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const PRIMARY_GOALS: GoalFocus[] = [
  'Routine Mastery',
  'Deep Focus',
  'Academic Excellence',
  'Fitness & Strength',
  'Clean Nutrition',
  'Sleep & Recovery',
];
