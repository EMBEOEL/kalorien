import type { Entry, Meal } from '@/lib/types';

export const MEAL_LABELS: Record<Meal, string> = {
  breakfast: 'Frühstück',
  lunch: 'Mittagessen',
  dinner: 'Abendessen',
  snack: 'Snacks',
};

export const MEAL_ORDER: Meal[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export function calculateTotals(entries: Entry[]) {
  return entries.reduce(
    (totals, entry) => ({
      calories: totals.calories + entry.calories,
      protein: totals.protein + entry.protein,
      carbs: totals.carbs + entry.carbs,
      fat: totals.fat + entry.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

export function calculateRemainingCalories(dailyCalories: number, consumedCalories: number, trainingCalories: number): number {
  return dailyCalories - consumedCalories + trainingCalories;
}

export function calculateRemainingWater(dailyWaterMl: number, drinkMl: number, foodWaterMl: number): number {
  return dailyWaterMl - drinkMl - foodWaterMl;
}

export function formatMacro(value: number): string {
  return `${Number.isInteger(value) ? value : value.toFixed(1)} g`;
}
