import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Heart,
  Minus,
  Plus,
  RefreshCw,
  Repeat,
  Search,
  Trash2,
  Utensils,
} from 'lucide-react';
import { useLifeTrack } from '@/context/LifeTrackContext';
import { Card } from '@/components/ui/Card';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import {
  DietCategory,
  GroceryCategory,
  MealSlot,
  PlannedMealEntry,
} from '@/types/domain';
import { addDays, formatDisplayDate, toDateKey } from '@/utils/date';
import { MEAL_SLOT_META } from './indianFoodLibrary';
import {
  calculateNutritionTargets,
  computeDayNutritionTotals,
  getAllFoods,
  getDietLabel,
  isFoodAllowedForUser,
  resolveEffectiveDiet,
} from './nutritionEngine';
import { GroceryListPanel, NutritionReportsPanel } from './GroceryReportPanel';

type NutritionTab = 'plan' | 'library' | 'grocery' | 'reports';

const PORTION_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export const NutritionView: React.FC = () => {
  const {
    snapshot,
    selectedDate,
    setSelectedDate,
    getEffectiveDayPlan,
    regenerateNutritionDayPlan,
    replaceMealInPlan,
    updateMealPortion,
    toggleMealLogged,
    logFoodToMealSlot,
    addCustomFood,
    deleteCustomFood,
    toggleFavoriteFood,
    setDietOverride,
    addWaterIntake,
    syncMealPlanToCalendar,
  } = useLifeTrack();

  const [tab, setTab] = useState<NutritionTab>('plan');
  const [planVariant, setPlanVariant] = useState(1);
  const [calendarSyncNotice, setCalendarSyncNotice] = useState(false);

  // Replace Meal Modal
  const [replaceTarget, setReplaceTarget] = useState<PlannedMealEntry | null>(null);
  const [replaceSearch, setReplaceSearch] = useState('');

  // Food Library Filter
  const [librarySearch, setLibrarySearch] = useState('');
  const [librarySlot, setLibrarySlot] = useState<MealSlot | 'all'>('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  // Add Custom Food Modal
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [cfName, setCfName] = useState('');
  const [cfSlot, setCfSlot] = useState<MealSlot>('lunch');
  const [cfDietTypes, setCfDietTypes] = useState<DietCategory[]>(['vegetarian']);
  const [cfPortionLabel, setCfPortionLabel] = useState('1 serving (200g)');
  const [cfCalories, setCfCalories] = useState(320);
  const [cfProtein, setCfProtein] = useState(14);
  const [cfCarbs, setCfCarbs] = useState(42);
  const [cfFats, setCfFats] = useState(10);
  const [cfFiber, setCfFiber] = useState(6);
  const [cfIngredientName, setCfIngredientName] = useState('');
  const [cfIngredientQty, setCfIngredientQty] = useState(150);
  const [cfIngredientUnit, setCfIngredientUnit] = useState('g');
  const [cfIngredientCat, setCfIngredientCat] = useState<GroceryCategory>('Produce & Herbs');
  const [cfError, setCfError] = useState<string | null>(null);

  const todayKey = toDateKey(new Date());
  const effectiveDiet = resolveEffectiveDiet(snapshot.profile, snapshot.nutrition.dietOverride);
  const targets = useMemo(() => calculateNutritionTargets(snapshot.profile), [snapshot.profile]);
  const allFoods = useMemo(
    () => getAllFoods(snapshot.nutrition.customFoods),
    [snapshot.nutrition.customFoods]
  );
  const foodMap = useMemo(() => new Map(allFoods.map((f) => [f.id, f])), [allFoods]);
  const favoriteSet = useMemo(
    () => new Set(snapshot.nutrition.favoriteFoodIds),
    [snapshot.nutrition.favoriteFoodIds]
  );

  const dayPlan = useMemo(
    () => getEffectiveDayPlan(selectedDate),
    [getEffectiveDayPlan, selectedDate]
  );
  const dayTotals = useMemo(
    () => computeDayNutritionTotals(dayPlan, allFoods),
    [dayPlan, allFoods]
  );

  const waterMl = snapshot.nutrition.waterIntakeMl[selectedDate] ?? 0;
  const waterPct = Math.min(100, Math.round((waterMl / targets.waterTargetMl) * 100));
  const caloriePct = Math.min(
    100,
    Math.round((dayTotals.loggedCalories / targets.caloriesTarget) * 100)
  );

  const safeFoodsForUser = useMemo(
    () =>
      allFoods.filter((f) =>
        isFoodAllowedForUser(f, effectiveDiet, snapshot.profile.foodAllergies)
      ),
    [allFoods, effectiveDiet, snapshot.profile.foodAllergies]
  );

  const replaceCandidates = useMemo(() => {
    if (!replaceTarget) return [];
    const q = replaceSearch.trim().toLowerCase();
    return safeFoodsForUser
      .filter((f) => f.slots.includes(replaceTarget.slot))
      .filter((f) => (!q ? true : f.name.toLowerCase().includes(q)))
      .sort((a, b) => Number(favoriteSet.has(b.id)) - Number(favoriteSet.has(a.id)));
  }, [replaceTarget, safeFoodsForUser, replaceSearch, favoriteSet]);

  const libraryFoods = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    return safeFoodsForUser
      .filter((f) => (librarySlot === 'all' ? true : f.slots.includes(librarySlot)))
      .filter((f) => (favoritesOnly ? favoriteSet.has(f.id) : true))
      .filter((f) => (!q ? true : f.name.toLowerCase().includes(q)));
  }, [safeFoodsForUser, librarySlot, favoritesOnly, librarySearch, favoriteSet]);

  const handleSyncCalendar = () => {
    syncMealPlanToCalendar(selectedDate);
    setCalendarSyncNotice(true);
    window.setTimeout(() => setCalendarSyncNotice(false), 3000);
  };

  const handleRegenerate = () => {
    const nextSeed = planVariant + 1;
    setPlanVariant(nextSeed);
    regenerateNutritionDayPlan(selectedDate, nextSeed);
  };

  const handleSaveCustomFood = (e: React.FormEvent) => {
    e.preventDefault();
    setCfError(null);
    if (!cfName.trim()) {
      setCfError('Please enter a food or meal name.');
      return;
    }
    const cals = Number(cfCalories);
    const prot = Number(cfProtein);
    const carbs = Number(cfCarbs);
    const fats = Number(cfFats);
    const fib = Number(cfFiber);
    if (!Number.isFinite(cals) || cals < 10 || cals > 3500) {
      setCfError('Calories must be between 10 and 3500 kcal.');
      return;
    }
    if (
      [prot, carbs, fats, fib].some((val) => !Number.isFinite(val) || val < 0 || val > 500)
    ) {
      setCfError('Macro values must be between 0g and 500g.');
      return;
    }

    const diets: DietCategory[] =
      cfDietTypes.length > 0 ? cfDietTypes : [effectiveDiet];
    const created = addCustomFood({
      name: cfName.trim(),
      dietTypes: diets,
      slots: [cfSlot],
      portionLabel: cfPortionLabel.trim() || '1 serving',
      calories: Math.round(cals),
      proteinG: Math.round(prot),
      carbsG: Math.round(carbs),
      fatsG: Math.round(fats),
      fiberG: Math.round(fib),
      allergens: [],
      ingredients: cfIngredientName.trim()
        ? [
            {
              name: cfIngredientName.trim(),
              quantity: Math.max(1, Number(cfIngredientQty) || 100),
              unit: cfIngredientUnit.trim() || 'g',
              category: cfIngredientCat,
            },
          ]
        : [],
    });

    // If user is on Daily Meal Plan, offer quick placement in that slot if unlogged
    const existingSlotMeal = dayPlan.meals.find((m) => m.slot === cfSlot);
    if (existingSlotMeal && !existingSlotMeal.logged) {
      replaceMealInPlan(selectedDate, existingSlotMeal.id, created.id);
    }

    setCustomModalOpen(false);
    setCfName('');
    setCfIngredientName('');
  };

  const toggleCfDiet = (diet: DietCategory) => {
    setCfDietTypes((prev) =>
      prev.includes(diet) ? prev.filter((d) => d !== diet) : [...prev, diet]
    );
  };

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Header & Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Diet & Nutrition Planner
            </h2>
            <Badge tone="emerald">{getDietLabel(effectiveDiet)}</Badge>
            {snapshot.profile.fitnessGoal && (
              <Badge tone="brand">{snapshot.profile.fitnessGoal}</Badge>
            )}
          </div>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Practical Indian meals personalized for your goals
            {snapshot.profile.foodAllergies.length > 0
              ? ` • Excluding: ${snapshot.profile.foodAllergies.join(', ')}`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Date Switcher */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setSelectedDate(addDays(selectedDate, -1))}
              aria-label="Previous day"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(todayKey)}
              className="px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-brand-600"
            >
              {selectedDate === todayKey ? 'Today' : formatDisplayDate(selectedDate)}
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(addDays(selectedDate, 1))}
              aria-label="Next day"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Diet Mode Selector */}
          <select
            value={effectiveDiet}
            onChange={(e) => setDietOverride(e.target.value as DietCategory)}
            aria-label="Diet mode"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <option value="vegetarian">Vegetarian</option>
            <option value="non_vegetarian">Non-Vegetarian</option>
            <option value="eggetarian">Eggetarian</option>
            <option value="vegan">Vegan</option>
          </select>

          <button
            type="button"
            onClick={() => setCustomModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Plus className="w-3.5 h-3.5" />
            Custom Food
          </button>

          <button
            type="button"
            onClick={handleSyncCalendar}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700 shadow-sm"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            {calendarSyncNotice ? 'Synced!' : 'Sync to Calendar'}
          </button>
        </div>
      </div>

      {targets.isEstimatedFromDefaults && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/30 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            Calorie & hydration targets are using baseline estimates. Add your exact age, height, and weight in Profile Settings for tailored calculations.
          </span>
        </div>
      )}

      {/* Daily Nutrition & Hydration Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-4 flex items-center gap-5">
          <ProgressRing
            value={caloriePct}
            size={96}
            strokeWidth={8}
            label={`${dayTotals.loggedCalories}`}
            sublabel={`/ ${targets.caloriesTarget} kcal`}
          />
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              Calories Logged
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {dayTotals.loggedCount} of {dayTotals.totalCount} meals eaten • Plan total{' '}
              {dayTotals.plannedCalories} kcal
            </p>
            <ProgressBar value={caloriePct} heightClass="h-1.5" />
          </div>
        </Card>

        <Card className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-4 gap-3 items-center">
          {[
            {
              label: 'Protein',
              val: dayTotals.loggedProteinG,
              target: targets.proteinTargetG,
              color: 'bg-emerald-500',
            },
            {
              label: 'Carbs',
              val: dayTotals.loggedCarbsG,
              target: targets.carbsTargetG,
              color: 'bg-brand-500',
            },
            {
              label: 'Fats',
              val: dayTotals.loggedFatsG,
              target: targets.fatsTargetG,
              color: 'bg-amber-500',
            },
            {
              label: 'Fiber',
              val: dayTotals.loggedFiberG,
              target: targets.fiberTargetG,
              color: 'bg-sky-500',
            },
          ].map((macro) => {
            const pct = Math.min(100, Math.round((macro.val / macro.target) * 100));
            return (
              <div key={macro.label} className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  {macro.label}
                </p>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {macro.val}g{' '}
                  <span className="text-[11px] font-medium text-slate-400">/ {macro.target}g</span>
                </p>
                <ProgressBar value={pct} colorClass={macro.color} heightClass="h-1.5" />
              </div>
            );
          })}
        </Card>

        <Card className="lg:col-span-3 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Droplets className="w-4 h-4 text-sky-500" />
              <span className="text-sm font-bold text-slate-900 dark:text-white">Water</span>
            </div>
            <span className="text-xs font-bold text-sky-600 dark:text-sky-400">
              {(waterMl / 1000).toFixed(2)} / {(targets.waterTargetMl / 1000).toFixed(1)} L
            </span>
          </div>

          <ProgressBar value={waterPct} colorClass="bg-sky-500" heightClass="h-2" />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => addWaterIntake(selectedDate, -250)}
              aria-label="Remove 250 ml water"
              className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => addWaterIntake(selectedDate, 250)}
              className="flex-1 rounded-lg bg-sky-50 dark:bg-sky-950/50 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100"
            >
              +250 ml
            </button>
            <button
              type="button"
              onClick={() => addWaterIntake(selectedDate, 500)}
              className="flex-1 rounded-lg bg-sky-600 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
            >
              +500 ml
            </button>
          </div>
        </Card>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 pb-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 -mx-1 px-1">
          {(
            [
              { id: 'plan', label: 'Daily Meal Plan' },
              { id: 'library', label: `Food Library & Favorites (${safeFoodsForUser.length})` },
              { id: 'grocery', label: 'Grocery List' },
              { id: 'reports', label: 'Daily & Weekly Reports' },
            ] as { id: NutritionTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                tab === t.id
                  ? 'bg-slate-900 text-white dark:bg-brand-600'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'plan' && (
          <button
            type="button"
            onClick={handleRegenerate}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Regenerate Day Plan
          </button>
        )}
      </div>

      {/* TAB 1: DAILY MEAL PLAN */}
      {tab === 'plan' && (
        <div className="space-y-3">
          {dayPlan.meals.map((meal) => {
            const food = foodMap.get(meal.foodId);
            if (!food) return null;
            const slotMeta = MEAL_SLOT_META[meal.slot];
            const mult = meal.portionMultiplier;
            const isFav = favoriteSet.has(food.id);

            const kcal = Math.round(food.calories * mult);
            const p = Math.round(food.proteinG * mult);
            const c = Math.round(food.carbsG * mult);
            const f = Math.round(food.fatsG * mult);
            const fib = Math.round(food.fiberG * mult);

            return (
              <Card
                key={meal.id}
                className={`transition-all ${
                  meal.logged
                    ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/30 dark:bg-emerald-950/10'
                    : ''
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => toggleMealLogged(selectedDate, meal.id)}
                      aria-label={`Log ${food.name} as eaten`}
                      className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition-colors ${
                        meal.logged
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : 'border-slate-300 dark:border-slate-600 hover:border-brand-500'
                      }`}
                    >
                      {meal.logged && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="brand">{slotMeta.label}</Badge>
                        <span className="text-[11px] font-medium text-slate-400">
                          {slotMeta.defaultStart}
                        </span>
                        {food.isCustom && <Badge tone="amber">Custom</Badge>}
                        {meal.logged && <Badge tone="emerald">Logged</Badge>}
                      </div>

                      <h4 className="mt-1.5 text-base font-bold text-slate-900 dark:text-white">
                        {food.name}
                      </h4>

                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Portion: <strong className="text-slate-700 dark:text-slate-200">{mult}x</strong>{' '}
                        ({food.portionLabel})
                        {food.ingredients.length > 0
                          ? ` • ${food.ingredients.map((i) => i.name).join(', ')}`
                          : ''}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold">
                        <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-slate-800 dark:text-slate-100">
                          {kcal} kcal
                        </span>
                        <span className="text-emerald-600 dark:text-emerald-400">P {p}g</span>
                        <span className="text-brand-600 dark:text-brand-400">C {c}g</span>
                        <span className="text-amber-600 dark:text-amber-400">F {f}g</span>
                        <span className="text-sky-600 dark:text-sky-400">Fiber {fib}g</span>
                      </div>
                    </div>
                  </div>

                  {/* Controls: Portion, Favorite, Replace, Log */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      value={mult}
                      onChange={(e) =>
                        updateMealPortion(selectedDate, meal.id, Number(e.target.value))
                      }
                      aria-label={`Portion size for ${food.name}`}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      {PORTION_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}x portion
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => toggleFavoriteFood(food.id)}
                      aria-label={isFav ? 'Remove from favorites' : 'Save to favorites'}
                      className={`rounded-xl border p-2 transition-colors ${
                        isFav
                          ? 'border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-400'
                          : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-500'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setReplaceTarget(meal);
                        setReplaceSearch('');
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                    >
                      <Repeat className="w-3.5 h-3.5" />
                      Replace
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleMealLogged(selectedDate, meal.id)}
                      className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        meal.logged
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'bg-slate-900 dark:bg-brand-600 text-white hover:opacity-90'
                      }`}
                    >
                      {meal.logged ? 'Logged' : 'Log Meal'}
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* TAB 2: FOOD LIBRARY & FAVORITES */}
      {tab === 'library' && (
        <Card className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
                placeholder="Search Indian meals, dal, roti, paneer, chicken, eggs..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3.5 py-2 text-xs text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={librarySlot}
                onChange={(e) => setLibrarySlot(e.target.value as MealSlot | 'all')}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <option value="all">All Meal Slots</option>
                {(Object.keys(MEAL_SLOT_META) as MealSlot[]).map((slot) => (
                  <option key={slot} value={slot}>
                    {MEAL_SLOT_META[slot].label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setFavoritesOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  favoritesOnly
                    ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${favoritesOnly ? 'fill-current' : ''}`} />
                Favorites
              </button>
            </div>
          </div>

          {libraryFoods.length === 0 ? (
            <div className="py-10 text-center">
              <Utensils className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
              <p className="mt-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                No matching foods for your current diet/allergy filters
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {libraryFoods.map((food) => {
                const isFav = favoriteSet.has(food.id);
                const primarySlot = food.slots[0] ?? 'lunch';
                return (
                  <div
                    key={food.id}
                    className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge tone="slate">{MEAL_SLOT_META[primarySlot].label}</Badge>
                            {food.isCustom && <Badge tone="amber">Custom</Badge>}
                          </div>
                          <h4 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
                            {food.name}
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {food.portionLabel}
                          </p>
                        </div>

                        <div className="flex items-center gap-1">
                          {food.isCustom && (
                            <button
                              type="button"
                              onClick={() => deleteCustomFood(food.id)}
                              aria-label={`Delete custom food ${food.name}`}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleFavoriteFood(food.id)}
                            aria-label="Toggle favorite"
                            className={`p-1.5 rounded-lg ${
                              isFav ? 'text-rose-500' : 'text-slate-400 hover:text-rose-500'
                            }`}
                          >
                            <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                          </button>
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <span>{food.calories} kcal</span>
                        <span>• P {food.proteinG}g</span>
                        <span>• C {food.carbsG}g</span>
                        <span>• F {food.fatsG}g</span>
                        <span>• Fiber {food.fiberG}g</span>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          logFoodToMealSlot(selectedDate, primarySlot, food.id, 1);
                          setTab('plan');
                        }}
                        className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
                      >
                        Log to {MEAL_SLOT_META[primarySlot].label}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* TAB 3: GROCERY LIST */}
      {tab === 'grocery' && <GroceryListPanel anchorDate={selectedDate} />}

      {/* TAB 4: REPORTS */}
      {tab === 'reports' && <NutritionReportsPanel anchorDate={selectedDate} />}

      {/* Replace Meal Modal */}
      <Modal
        open={Boolean(replaceTarget)}
        onClose={() => setReplaceTarget(null)}
        title={
          replaceTarget
            ? `Replace ${MEAL_SLOT_META[replaceTarget.slot].label}`
            : 'Replace Meal'
        }
        subtitle={`Showing ${getDietLabel(effectiveDiet)} options safe for your allergy profile.`}
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={replaceSearch}
              onChange={(e) => setReplaceSearch(e.target.value)}
              placeholder="Filter alternatives..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3.5 py-2 text-xs text-slate-900 dark:text-white"
            />
          </div>

          <div className="max-h-80 overflow-y-auto space-y-2">
            {replaceCandidates.map((cand) => {
              const isCurrent = replaceTarget?.foodId === cand.id;
              return (
                <button
                  key={cand.id}
                  type="button"
                  onClick={() => {
                    if (replaceTarget) {
                      replaceMealInPlan(selectedDate, replaceTarget.id, cand.id);
                    }
                    setReplaceTarget(null);
                  }}
                  className={`w-full rounded-xl border p-3 text-left transition-all ${
                    isCurrent
                      ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-950/40'
                      : 'border-slate-200 dark:border-slate-800 hover:border-brand-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {cand.name}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {favoriteSet.has(cand.id) && (
                        <Heart className="w-3.5 h-3.5 text-rose-500 fill-current" />
                      )}
                      <Badge tone="slate">{cand.calories} kcal</Badge>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {cand.portionLabel} • P {cand.proteinG}g • C {cand.carbsG}g • F {cand.fatsG}g •
                    Fiber {cand.fiberG}g
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </Modal>

      {/* Add Custom Food Modal */}
      <Modal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        title="Add Custom Food / Home Meal"
        subtitle="Create your own food entry with nutrition values and grocery ingredient."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSaveCustomFood} className="space-y-4">
          {cfError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
              {cfError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Food / Meal Name *
              </label>
              <input
                type="text"
                required
                value={cfName}
                onChange={(e) => setCfName(e.target.value)}
                placeholder="e.g. Ragi Malt with Whey / Sattu Shake"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Meal Slot
              </label>
              <select
                value={cfSlot}
                onChange={(e) => setCfSlot(e.target.value as MealSlot)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                {(Object.keys(MEAL_SLOT_META) as MealSlot[]).map((slot) => (
                  <option key={slot} value={slot}>
                    {MEAL_SLOT_META[slot].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
              Portion Description
            </label>
            <input
              type="text"
              value={cfPortionLabel}
              onChange={(e) => setCfPortionLabel(e.target.value)}
              placeholder="e.g. 1 glass (300ml) or 1 bowl (200g)"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {[
              { label: 'Calories', val: cfCalories, set: setCfCalories },
              { label: 'Protein (g)', val: cfProtein, set: setCfProtein },
              { label: 'Carbs (g)', val: cfCarbs, set: setCfCarbs },
              { label: 'Fats (g)', val: cfFats, set: setCfFats },
              { label: 'Fiber (g)', val: cfFiber, set: setCfFiber },
            ].map((field) => (
              <div key={field.label}>
                <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">
                  {field.label}
                </label>
                <input
                  type="number"
                  min={0}
                  value={field.val}
                  onChange={(e) => field.set(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                />
              </div>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
              Compatible Diets
            </label>
            <div className="flex flex-wrap gap-2">
              {(['vegetarian', 'non_vegetarian', 'eggetarian', 'vegan'] as DietCategory[]).map(
                (d) => {
                  const active = cfDietTypes.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleCfDiet(d)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                        active
                          ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {getDietLabel(d)}
                    </button>
                  );
                }
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input
              type="text"
              value={cfIngredientName}
              onChange={(e) => setCfIngredientName(e.target.value)}
              placeholder="Primary ingredient (optional)"
              className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
            <input
              type="number"
              min={1}
              value={cfIngredientQty}
              onChange={(e) => setCfIngredientQty(Number(e.target.value))}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
            <select
              value={cfIngredientUnit}
              onChange={(e) => setCfIngredientUnit(e.target.value)}
              aria-label="Ingredient unit"
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
            >
              <option value="g">g</option>
              <option value="ml">ml</option>
              <option value="pcs">pcs</option>
              <option value="tbsp">tbsp</option>
              <option value="cups">cups</option>
            </select>
            <select
              value={cfIngredientCat}
              onChange={(e) => setCfIngredientCat(e.target.value as GroceryCategory)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
            >
              <option value="Produce & Herbs">Produce</option>
              <option value="Grains & Pulses">Grains & Pulses</option>
              <option value="Protein & Eggs">Protein & Eggs</option>
              <option value="Dairy & Alternatives">Dairy & Alt</option>
              <option value="Nuts, Seeds & Pantry">Pantry</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setCustomModalOpen(false)}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Save Custom Food
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
