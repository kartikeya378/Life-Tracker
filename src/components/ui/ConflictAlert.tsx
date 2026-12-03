import React from 'react';
import { AlertTriangle, Sparkles } from 'lucide-react';
import { ConflictItem } from '@/utils/schedule';
import { formatTime12h } from '@/utils/date';

interface ConflictAlertProps {
  conflicts: ConflictItem[];
  onSuggestFreeSlot?: () => void;
}

export const ConflictAlert: React.FC<ConflictAlertProps> = ({ conflicts, onSuggestFreeSlot }) => {
  if (conflicts.length === 0) return null;

  return (
    <div className="rounded-xl border border-amber-300/80 dark:border-amber-700/70 bg-amber-50/90 dark:bg-amber-950/40 p-3.5 space-y-2">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
            Schedule Conflict Detected ({conflicts.length}{' '}
            {conflicts.length === 1 ? 'overlap' : 'overlaps'})
          </p>
          <ul className="mt-1 space-y-0.5">
            {conflicts.map((c) => (
              <li key={c.id} className="text-xs text-amber-800 dark:text-amber-300 truncate">
                • {c.title} ({formatTime12h(c.startTime)} – {formatTime12h(c.endTime)})
              </li>
            ))}
          </ul>
        </div>
      </div>

      {onSuggestFreeSlot && (
        <button
          type="button"
          onClick={onSuggestFreeSlot}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Auto-pick next free slot
        </button>
      )}
    </div>
  );
};
