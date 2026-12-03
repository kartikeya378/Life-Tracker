import React from 'react';
import { LifeTrackProvider, useLifeTrack } from '@/context/LifeTrackContext';
import { MODULE_MAP } from '@/config/modules';
import { AppShell } from '@/components/layout/AppShell';
import { OverviewView } from '@/features/overview/OverviewView';
import { RoutineView } from '@/features/routine/RoutineView';
import { CalendarView } from '@/features/calendar/CalendarView';
import { ProfileView } from '@/features/profile/ProfileView';
import { OnboardingModal } from '@/features/profile/OnboardingModal';
import { StudyPortalView } from '@/features/study/StudyPortalView';
import { NutritionView } from '@/features/nutrition/NutritionView';
import { FitnessView } from '@/features/fitness/FitnessView';
import { SleepView } from '@/features/sleep/SleepView';
import { AnalyticsView } from '@/features/analytics/AnalyticsView';
import { AssistantView } from '@/features/assistant/AssistantView';
import { PlannedModuleView } from '@/features/placeholders/PlannedModuleView';

const ActiveWorkspace: React.FC = () => {
  const { activeModule } = useLifeTrack();
  const moduleConfig = MODULE_MAP[activeModule];

  const renderView = () => {
    switch (activeModule) {
      case 'overview':
        return <OverviewView />;
      case 'routine':
        return <RoutineView />;
      case 'calendar':
        return <CalendarView />;
      case 'profile':
        return <ProfileView />;
      case 'study':
        return <StudyPortalView />;
      case 'nutrition':
        return <NutritionView />;
      case 'fitness':
        return <FitnessView />;
      case 'sleep':
        return <SleepView />;
      case 'analytics':
        return <AnalyticsView />;
      case 'assistant':
        return <AssistantView />;
      default:
        return <PlannedModuleView module={moduleConfig} />;
    }
  };

  return (
    <AppShell>
      {renderView()}
      <OnboardingModal />
    </AppShell>
  );
};

export const App: React.FC = () => {
  return (
    <LifeTrackProvider>
      <ActiveWorkspace />
    </LifeTrackProvider>
  );
};

export default App;
