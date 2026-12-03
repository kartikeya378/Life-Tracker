import { ModuleConfig } from '@/types/domain';

export const LIFETRACK_MODULES: ModuleConfig[] = [
  {
    id: 'overview',
    label: 'Dashboard',
    shortLabel: 'Overview',
    phase: 1,
    status: 'active',
    section: 'core',
    description: 'Personalized command center combining profile goals, daily routines, and scheduled blocks.',
  },
  {
    id: 'routine',
    label: 'Daily Routine',
    shortLabel: 'Routine',
    phase: 3,
    status: 'active',
    section: 'core',
    description: 'Recurring daily activities, start/end times, reminders, missed-activity rescheduling, and streaks.',
  },
  {
    id: 'calendar',
    label: 'Calendar & Schedule',
    shortLabel: 'Calendar',
    phase: 3,
    status: 'active',
    section: 'core',
    description: 'Daily, weekly, and monthly interactive calendar with conflict detection and connected tracking.',
  },
  {
    id: 'profile',
    label: 'Profile & Settings',
    shortLabel: 'Profile',
    phase: 2,
    status: 'active',
    section: 'core',
    description: 'Personal metrics, fitness & dietary profile, college/work schedule, study goals, and database sync.',
  },
  {
    id: 'study',
    label: 'Study & Academics',
    shortLabel: 'Study',
    phase: 4,
    status: 'active',
    section: 'lifestyle',
    description: 'Academic productivity portal with syllabus tracking, Pomodoro/focus timers, assignments, exams, revisions, and weekly analytics.',
  },
  {
    id: 'fitness',
    label: 'Fitness & Workouts',
    shortLabel: 'Fitness',
    phase: 6,
    status: 'active',
    section: 'lifestyle',
    description: 'Personalized home workout planner, live set/rep & rest timer player, exercise library, and PR tracking.',
  },
  {
    id: 'nutrition',
    label: 'Diet & Nutrition',
    shortLabel: 'Nutrition',
    phase: 5,
    status: 'active',
    section: 'lifestyle',
    description: 'Personalized Indian meal planner, macro & water tracking, grocery list generator, and nutrition reports.',
  },
  {
    id: 'sleep',
    label: 'Sleep & Hydration',
    shortLabel: 'Sleep & Water',
    phase: 7,
    status: 'active',
    section: 'lifestyle',
    description: 'Sleep duration & quality logging paired with daily hydration intake tracking.',
  },
  {
    id: 'analytics',
    label: 'Analytics & Reports',
    shortLabel: 'Analytics',
    phase: 7,
    status: 'active',
    section: 'intelligence',
    description: 'Weekly and monthly reports across routine, study, fitness, nutrition, hydration, and sleep.',
  },
  {
    id: 'assistant',
    label: 'AI Assistant',
    shortLabel: 'AI Coach',
    phase: 7,
    status: 'active',
    section: 'intelligence',
    description: 'Data-grounded assistant for daily planning, study schedules, meals, workouts, and goal breakdown.',
  },
];

export const MODULE_MAP: Record<ModuleConfig['id'], ModuleConfig> = LIFETRACK_MODULES.reduce(
  (acc, mod) => {
    acc[mod.id] = mod;
    return acc;
  },
  {} as Record<ModuleConfig['id'], ModuleConfig>
);
