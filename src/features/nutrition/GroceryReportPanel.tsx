import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Copy,
  Droplets,
  Plus,
  ShoppingBasket,
  Trash2,
} from 'lucide-react';
import { useLifeTrack } from '@/context/LifeTrackContext';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Badge } from '@/components/ui/Badge';
import { GroceryCategory } from '@/types/domain';
import { addDays, formatDisplayDate, toDateKey } from '@/utils/date';
import {
  aggregateGroceryList,
  calculateNutritionTargets,
  computeDayNutritionTotals,
  getAllFoods,
  resolveEffectiveDiet,
} from './nutritionEngine';

export const GroceryListPanel: React.FC<{ anchorDate: string }> = ({ anchorDate }) => {
  const {
    snapshot,
    toggleGroceryChecked,
    addCustomGroceryItem,
    removeCustomGroceryItem,
    clearCheckedGroceries,
  } = useLifeTrack();

  const [daysRange, setDaysRange] = useState<1 | 3 | 7>(3);
  const [extraItem, setExtraItem] = useState('');
  const [copiedNotice, setCopiedNotice] = useState(false);

  const diet = resolveEffectiveDiet(snapshot.profile, snapshot.nutrition.dietOverride);
  const allFoods = useMemo(
    () => getAllFoods(snapshot.nutrition.customFoods),
    [snapshot.nutrition.customFoods]
  );

  const items = useMemo(
    () =>
      aggregateGroceryList(
        snapshot.nutrition.dayPlans,
        anchorDate,
        daysRange,
        snapshot.profile,
        diet,
        allFoods,
        snapshot.nutrition.favoriteFoodIds
      ),
    [
      snapshot.nutrition.dayPlans,
      anchorDate,
      daysRange,
      snapshot.profile,
      diet,
      allFoods,
      snapshot.nutrition.favoriteFoodIds,
    ]
  );

  const grouped = useMemo(() => {
    const map: Partial<Record<GroceryCategory, typeof items>> = {};
    for (const item of items) {
      map[item.category] = [...(map[item.category] ?? []), item];
    }
    return map;
  }, [items]);

  const checkedSet = useMemo(
    () => new Set(snapshot.nutrition.checkedGroceryItems),
    [snapshot.nutrition.checkedGroceryItems]
  );

  const handleCopyList = async () => {
    const lines: string[] = [`LifeTrack AI Grocery List (${daysRange} day${daysRange > 1 ? 's' : ''}):`];
    for (const item of items) {
      const done = checkedSet.has(item.key) ? '[x]' : '[ ]';
      lines.push(`${done} ${item.name} — ${item.quantity} ${item.unit}`);
    }
    for (const custom of snapshot.nutrition.customGroceryItems) {
      const done = checkedSet.has(`custom::${custom}`) ? '[x]' : '[ ]';
      lines.push(`${done} ${custom}`);
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!extraItem.trim()) return;
    addCustomGroceryItem(extraItem);
    setExtraItem('');
  };

  return (
    <Card className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <ShoppingBasket className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Smart Indian Grocery List
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Auto-generated from your planned meals and portion sizes starting{' '}
              {formatDisplayDate(anchorDate)}.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
            {([1, 3, 7] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDaysRange(d)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  daysRange === d
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {d === 1 ? '1 Day' : `${d} Days`}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void handleCopyList()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Copy className="w-3.5 h-3.5" />
            {copiedNotice ? 'Copied!' : 'Copy'}
          </button>

          {snapshot.nutrition.checkedGroceryItems.length > 0 && (
            <button
              type="button"
              onClick={clearCheckedGroceries}
              className="text-xs font-semibold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            >
              Uncheck all
            </button>
          )}
        </div>
      </div>

      {/* Add custom grocery item */}
      <form onSubmit={handleAddCustom} className="flex gap-2">
        <input
          type="text"
          value={extraItem}
          onChange={(e) => setExtraItem(e.target.value)}
          placeholder="Add extra pantry item (e.g. Haldi, Hing, Fresh Coriander)..."
          className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1 rounded-xl bg-slate-900 dark:bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
        >
          <Plus className="w-3.5 h-3.5" />
          Add
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(Object.keys(grouped) as GroceryCategory[]).map((cat) => {
          const catItems = grouped[cat] ?? [];
          return (
            <div
              key={cat}
              className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {cat}
                </h4>
                <Badge tone="slate">{catItems.length}</Badge>
              </div>
              <ul className="space-y-1.5">
                {catItems.map((item) => {
                  const checked = checkedSet.has(item.key);
                  return (
                    <li key={item.key}>
                      <button
                        type="button"
                        onClick={() => toggleGroceryChecked(item.key)}
                        className="w-full flex items-center justify-between gap-2 text-left py-1 text-xs"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              checked
                                ? 'border-emerald-500 bg-emerald-500 text-white'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            {checked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                          </span>
                          <span
                            className={`truncate font-medium ${
                              checked
                                ? 'line-through text-slate-400'
                                : 'text-slate-800 dark:text-slate-100'
                            }`}
                          >
                            {item.name}
                          </span>
                        </span>
                        <span className="shrink-0 font-semibold text-slate-500 dark:text-slate-400">
                          {item.quantity} {item.unit}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}

        {snapshot.nutrition.customGroceryItems.length > 0 && (
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 p-3.5 space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Added Extras
            </h4>
            <ul className="space-y-1.5">
              {snapshot.nutrition.customGroceryItems.map((label) => {
                const key = `custom::${label}`;
                const checked = checkedSet.has(key);
                return (
                  <li key={key} className="flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => toggleGroceryChecked(key)}
                      className="flex items-center gap-2 min-w-0 flex-1 text-left py-1"
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          checked
                            ? 'border-emerald-500 bg-emerald-500 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {checked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </span>
                      <span
                        className={`truncate font-medium ${
                          checked
                            ? 'line-through text-slate-400'
                            : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {label}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeCustomGroceryItem(label)}
                      aria-label={`Remove ${label}`}
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </Card>
  );
};

export const NutritionReportsPanel: React.FC<{ anchorDate: string }> = ({ anchorDate }) => {
  const { snapshot } = useLifeTrack();
  const targets = useMemo(() => calculateNutritionTargets(snapshot.profile), [snapshot.profile]);
  const allFoods = useMemo(
    () => getAllFoods(snapshot.nutrition.customFoods),
    [snapshot.nutrition.customFoods]
  );
  const todayKey = toDateKey(new Date());

  const weeklyRows = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const dateKey = addDays(anchorDate, i - 6);
      const plan = snapshot.nutrition.dayPlans[dateKey];
      const totals = computeDayNutritionTotals(plan, allFoods);
      const waterMl = snapshot.nutrition.waterIntakeMl[dateKey] ?? 0;
      return {
        dateKey,
        label: formatDisplayDate(dateKey, { weekday: 'short' }),
        ...totals,
        waterMl,
      };
    });
  }, [anchorDate, snapshot.nutrition.dayPlans, snapshot.nutrition.waterIntakeMl, allFoods]);

  const loggedDays = weeklyRows.filter((r) => r.loggedCalories > 0);
  const avgCalories =
    loggedDays.length > 0
      ? Math.round(
          loggedDays.reduce((sum, r) => sum + r.loggedCalories, 0) / loggedDays.length
        )
      : 0;
  const avgProtein =
    loggedDays.length > 0
      ? Math.round(
          loggedDays.reduce((sum, r) => sum + r.loggedProteinG, 0) / loggedDays.length
        )
      : 0;
  const avgWaterL =
    Math.round(
      (weeklyRows.reduce((sum, r) => sum + r.waterMl, 0) / 7 / 1000) * 10
    ) / 10;

  const maxCalChart = Math.max(
    targets.caloriesTarget,
    ...weeklyRows.map((r) => r.loggedCalories),
    1000
  );

  const selectedDayRow = weeklyRows[weeklyRows.length - 1];

  return (
    <div className="space-y-6">
      {/* Daily + Weekly Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Selected Day Intake
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">
            {selectedDayRow.loggedCalories} kcal
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Target {targets.caloriesTarget} kcal • {selectedDayRow.loggedCount}/
            {selectedDayRow.totalCount || 5} meals logged
          </p>
        </Card>

        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            7-Day Avg Calories
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">
            {avgCalories} kcal
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Across {loggedDays.length} {loggedDays.length === 1 ? 'day' : 'days'} with logged meals
          </p>
        </Card>

        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            7-Day Avg Protein
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">
            {avgProtein}g
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Daily target {targets.proteinTargetG}g
          </p>
        </Card>

        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            7-Day Avg Water
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">
            {avgWaterL} L
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Target {(targets.waterTargetMl / 1000).toFixed(1)} L/day
          </p>
        </Card>
      </div>

      {/* 7-Day Calorie Chart + Daily Breakdown Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-brand-600 dark:text-brand-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                7-Day Logged Calories
              </h3>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Goal: {targets.caloriesTarget} kcal
            </span>
          </div>

          <div className="grid grid-cols-7 gap-2 items-end h-44 pt-4">
            {weeklyRows.map((row) => {
              const heightPct =
                row.loggedCalories > 0
                  ? Math.max(8, Math.round((row.loggedCalories / maxCalChart) * 100))
                  : 4;
              const isToday = row.dateKey === todayKey;

              return (
                <div key={row.dateKey} className="flex flex-col items-center h-full justify-end gap-1.5">
                  <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                    {row.loggedCalories > 0 ? row.loggedCalories : '0'}
                  </span>
                  <div className="w-full max-w-[34px] flex-1 flex items-end">
                    <div
                      title={`${row.dateKey}: ${row.loggedCalories} kcal, ${row.loggedProteinG}g protein`}
                      className={`w-full rounded-t-lg transition-all duration-500 ${
                        row.loggedCalories === 0
                          ? 'bg-slate-100 dark:bg-slate-800'
                          : isToday
                          ? 'bg-brand-600'
                          : 'bg-emerald-500'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {row.label}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="lg:col-span-6 space-y-3">
          <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Daily Macro & Hydration Log
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Protein, carbs, fats, fiber, and water intake over the last 7 days.
            </p>
          </div>

          <div className="space-y-2.5">
            {weeklyRows.map((row) => {
              const waterPct = Math.min(
                100,
                Math.round((row.waterMl / targets.waterTargetMl) * 100)
              );
              return (
                <div
                  key={row.dateKey}
                  className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 px-3.5 py-2.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {formatDisplayDate(row.dateKey, {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                    <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                      {row.loggedCalories} kcal • P {row.loggedProteinG}g • C {row.loggedCarbsG}g • F{' '}
                      {row.loggedFatsG}g • Fiber {row.loggedFiberG}g
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Droplets className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                    <div className="flex-1">
                      <ProgressBar
                        value={waterPct}
                        colorClass="bg-sky-500"
                        heightClass="h-1.5"
                      />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                      {(row.waterMl / 1000).toFixed(2)}L
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
};
