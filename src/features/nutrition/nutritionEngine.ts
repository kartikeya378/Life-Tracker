import {
  DietCategory,
  FoodItem,
  GroceryCategory,
  MealSlot,
  NutritionDayPlan,
  PlannedMealEntry,
  UserProfile,
} from '@/types/domain';
import { addDays } from '@/utils/date';
import { INDIAN_FOOD_LIBRARY } from './indianFoodLibrary';

export interface NutritionTargets {
  caloriesTarget: number;
  proteinTargetG: number;
  carbsTargetG: number;
  fatsTargetG: number;
  fiberTargetG: number;
  waterTargetMl: number;
  isEstimatedFromDefaults: boolean;
}

export function resolveEffectiveDiet(
  profile: UserProfile,
  dietOverride: DietCategory | ''
): DietCategory {
  if (dietOverride) return dietOverride;
  switch (profile.dietaryPreference) {
    case 'Vegan':
      return 'vegan';
    case 'Vegetarian':
      return 'vegetarian';
    case 'Eggetarian':
      return 'eggetarian';
    default:
      return 'non_vegetarian';
  }
}

export function getDietLabel(diet: DietCategory): string {
  switch (diet) {
    case 'vegetarian':
      return 'Vegetarian';
    case 'non_vegetarian':
      return 'Non-Vegetarian';
    case 'eggetarian':
      return 'Eggetarian';
    case 'vegan':
      return 'Vegan';
  }
}

export function calculateNutritionTargets(profile: UserProfile): NutritionTargets {
  const hasRealMetrics = Boolean(profile.weightKg && profile.heightCm && profile.age);
  const weight = profile.weightKg ?? 68;
  const height = profile.heightCm ?? 170;
  const age = profile.age ?? 25;

  // Neutral Mifflin-St Jeor baseline when sex is not specified
  const bmr = 10 * weight + 6.25 * height - 5 * age - 78;

  const activityMultiplier =
    profile.workoutExperience === 'Advanced'
      ? 1.6
      : profile.workoutExperience === 'Intermediate'
      ? 1.48
      : profile.workoutExperience === 'Beginner'
      ? 1.38
      : 1.35;

  const maintenance = Math.round(bmr * activityMultiplier);

  let caloriesTarget = maintenance;
  let proteinPerKg = 1.25;

  switch (profile.fitnessGoal) {
    case 'Lose Fat':
      caloriesTarget = Math.max(1400, maintenance - 375);
      proteinPerKg = 1.5;
      break;
    case 'Build Muscle':
    case 'Strength & Conditioning':
      caloriesTarget = maintenance + 250;
      proteinPerKg = 1.7;
      break;
    case 'Improve Endurance':
      caloriesTarget = maintenance + 150;
      proteinPerKg = 1.4;
      break;
    default:
      caloriesTarget = Math.max(1500, maintenance);
      proteinPerKg = 1.25;
  }

  // Round to nearest 25 kcal for clean UI
  caloriesTarget = Math.round(caloriesTarget / 25) * 25;

  const proteinTargetG = Math.round(weight * proteinPerKg);
  const fatsTargetG = Math.round((caloriesTarget * 0.27) / 9);
  const remainingCalories = Math.max(200, caloriesTarget - proteinTargetG * 4 - fatsTargetG * 9);
  const carbsTargetG = Math.round(remainingCalories / 4);
  const fiberTargetG = caloriesTarget >= 2300 ? 34 : 28;
  const waterTargetMl = Math.min(4000, Math.max(2000, Math.round((weight * 35) / 100) * 100));

  return {
    caloriesTarget,
    proteinTargetG,
    carbsTargetG,
    fatsTargetG,
    fiberTargetG,
    waterTargetMl,
    isEstimatedFromDefaults: !hasRealMetrics,
  };
}

const ALLERGY_SYNONYMS: Record<string, string[]> = {
  'Dairy / Lactose': ['dairy', 'lactose', 'paneer', 'curd', 'dahi', 'milk', 'chaas', 'raita', 'ghee'],
  'Gluten / Wheat': ['gluten', 'wheat', 'atta', 'roti', 'phulka', 'dalia', 'suji', 'rava', 'semolina'],
  Peanuts: ['peanut', 'groundnut'],
  'Tree Nuts': ['almond', 'cashew', 'walnut', 'pistachio', 'nut'],
  Soy: ['soy', 'soya', 'tofu'],
  Eggs: ['egg'],
  Fish: ['fish', 'rohu', 'surmai', 'salmon'],
  Shellfish: ['shrimp', 'prawn', 'crab', 'shellfish'],
  Sesame: ['sesame', 'til'],
};

export function isFoodAllowedForUser(
  food: FoodItem,
  diet: DietCategory,
  allergies: string[]
): boolean {
  if (!food.dietTypes.includes(diet)) return false;
  if (allergies.length === 0) return true;

  const allergenLower = food.allergens.map((a) => a.toLowerCase());
  const ingredientText = food.ingredients.map((i) => i.name.toLowerCase()).join(' ');
  const titleLower = food.name.toLowerCase();

  for (const userAllergy of allergies) {
    const clean = userAllergy.trim();
    if (!clean) continue;
    const lower = clean.toLowerCase();
    if (allergenLower.includes(lower)) return false;

    const keywords = ALLERGY_SYNONYMS[clean] ?? [lower];
    for (const kw of keywords) {
      if (
        allergenLower.some((a) => a.includes(kw)) ||
        ingredientText.includes(kw) ||
        titleLower.includes(kw)
      ) {
        return false;
      }
    }
  }
  return true;
}

function hashDateString(dateKey: string, salt: number): number {
  let h = salt * 31;
  for (let i = 0; i < dateKey.length; i++) {
    h = (h * 33 + dateKey.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function getAllFoods(customFoods: FoodItem[]): FoodItem[] {
  return [...customFoods, ...INDIAN_FOOD_LIBRARY];
}

export function generateDailyMealPlan(
  dateKey: string,
  profile: UserProfile,
  diet: DietCategory,
  allFoods: FoodItem[],
  favoriteFoodIds: string[] = [],
  variantOffset: number = 0
): NutritionDayPlan {
  const targets = calculateNutritionTargets(profile);
  const slots: MealSlot[] = ['breakfast', 'morning_snack', 'lunch', 'evening_snack', 'dinner'];

  const safeFoods = allFoods.filter((f) =>
    isFoodAllowedForUser(f, diet, profile.foodAllergies)
  );

  const chosen: PlannedMealEntry[] = [];
  let baseCalories = 0;

  slots.forEach((slot, idx) => {
    const candidates = safeFoods.filter((f) => f.slots.includes(slot));
    const pool = candidates.length > 0 ? candidates : safeFoods;

    // Prioritize favorites lightly while rotating daily via deterministic index
    const sorted = [...pool].sort((a, b) => {
      const aFav = favoriteFoodIds.includes(a.id) ? 1 : 0;
      const bFav = favoriteFoodIds.includes(b.id) ? 1 : 0;
      if (aFav !== bFav && variantOffset === 0) return bFav - aFav;
      return a.id.localeCompare(b.id);
    });

    const picked =
      sorted.length > 0
        ? sorted[(hashDateString(dateKey, idx + 1 + variantOffset) + variantOffset) % sorted.length]
        : INDIAN_FOOD_LIBRARY[0];

    baseCalories += picked.calories;
    chosen.push({
      id: `meal-${dateKey}-${slot}`,
      slot,
      foodId: picked.id,
      portionMultiplier: 1,
      logged: false,
    });
  });

  // Scale main meals proportionally if user's target calories differ significantly from 1x sum
  if (baseCalories > 0) {
    const ratio = targets.caloriesTarget / baseCalories;
    let multiplier = 1;
    if (ratio >= 1.32) multiplier = 1.5;
    else if (ratio >= 1.15) multiplier = 1.25;
    else if (ratio <= 0.8) multiplier = 0.75;

    if (multiplier !== 1) {
      for (const entry of chosen) {
        if (entry.slot === 'breakfast' || entry.slot === 'lunch' || entry.slot === 'dinner') {
          entry.portionMultiplier = multiplier;
        }
      }
    }
  }

  return {
    date: dateKey,
    meals: chosen,
  };
}

export interface DayNutritionTotals {
  loggedCalories: number;
  loggedProteinG: number;
  loggedCarbsG: number;
  loggedFatsG: number;
  loggedFiberG: number;
  plannedCalories: number;
  loggedCount: number;
  totalCount: number;
}

export function computeDayNutritionTotals(
  plan: NutritionDayPlan | undefined,
  allFoods: FoodItem[]
): DayNutritionTotals {
  const foodMap = new Map(allFoods.map((f) => [f.id, f]));
  const totals: DayNutritionTotals = {
    loggedCalories: 0,
    loggedProteinG: 0,
    loggedCarbsG: 0,
    loggedFatsG: 0,
    loggedFiberG: 0,
    plannedCalories: 0,
    loggedCount: 0,
    totalCount: plan?.meals.length ?? 0,
  };

  if (!plan) return totals;

  for (const meal of plan.meals) {
    const food = foodMap.get(meal.foodId);
    if (!food) continue;
    const mult = meal.portionMultiplier;
    totals.plannedCalories += Math.round(food.calories * mult);

    if (meal.logged) {
      totals.loggedCount += 1;
      totals.loggedCalories += Math.round(food.calories * mult);
      totals.loggedProteinG += Math.round(food.proteinG * mult);
      totals.loggedCarbsG += Math.round(food.carbsG * mult);
      totals.loggedFatsG += Math.round(food.fatsG * mult);
      totals.loggedFiberG += Math.round(food.fiberG * mult);
    }
  }

  return totals;
}

export interface AggregatedGroceryItem {
  key: string;
  name: string;
  quantity: number;
  unit: string;
  category: GroceryCategory;
}

export function aggregateGroceryList(
  plansByDate: Record<string, NutritionDayPlan>,
  startDate: string,
  daysCount: number,
  profile: UserProfile,
  diet: DietCategory,
  allFoods: FoodItem[],
  favoriteFoodIds: string[]
): AggregatedGroceryItem[] {
  const foodMap = new Map(allFoods.map((f) => [f.id, f]));
  const map = new Map<string, AggregatedGroceryItem>();

  for (let i = 0; i < daysCount; i++) {
    const d = addDays(startDate, i);
    const plan =
      plansByDate[d] ?? generateDailyMealPlan(d, profile, diet, allFoods, favoriteFoodIds, 0);

    for (const meal of plan.meals) {
      const food = foodMap.get(meal.foodId);
      if (!food) continue;
      for (const ing of food.ingredients) {
        const cleanName = ing.name.trim();
        const key = `${cleanName.toLowerCase()}__${ing.unit.toLowerCase()}`;
        const existing = map.get(key);
        const addQty = Math.round(ing.quantity * meal.portionMultiplier * 10) / 10;
        if (existing) {
          existing.quantity = Math.round((existing.quantity + addQty) * 10) / 10;
        } else {
          map.set(key, {
            key,
            name: cleanName,
            quantity: addQty,
            unit: ing.unit,
            category: ing.category,
          });
        }
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}
