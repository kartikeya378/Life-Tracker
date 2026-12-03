import React from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckSquare,
  Dumbbell,
  LayoutDashboard,
  MoonStar,
  Sparkles,
  UserCircle2,
  Utensils,
} from 'lucide-react';
import { ModuleId } from '@/types/domain';

interface ModuleIconProps {
  id: ModuleId;
  className?: string;
}

export const ModuleIcon: React.FC<ModuleIconProps> = ({ id, className = 'w-4 h-4' }) => {
  switch (id) {
    case 'overview':
      return <LayoutDashboard className={className} />;
    case 'routine':
      return <CheckSquare className={className} />;
    case 'calendar':
      return <CalendarDays className={className} />;
    case 'profile':
      return <UserCircle2 className={className} />;
    case 'study':
      return <BookOpen className={className} />;
    case 'fitness':
      return <Dumbbell className={className} />;
    case 'nutrition':
      return <Utensils className={className} />;
    case 'sleep':
      return <MoonStar className={className} />;
    case 'analytics':
      return <BarChart3 className={className} />;
    case 'assistant':
      return <Sparkles className={className} />;
  }
};
