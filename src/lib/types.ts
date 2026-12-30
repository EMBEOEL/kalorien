export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;

export type Meal = (typeof MEALS)[number];

export type User = {
  id: number;
  email: string;
  displayName: string;
  createdAt: string;
};

export type Entry = {
  id: number;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  meal: Meal;
  consumedOn: string;
  consumedAt: string;
  createdAt: string;
  updatedAt: string;
};

export type EntryInput = {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  meal: Meal;
  consumedOn: string;
  consumedAt: string;
};

export type Goal = {
  dailyCalories: number;
  updatedAt: string;
};
