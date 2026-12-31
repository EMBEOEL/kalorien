export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export const FOOD_CATEGORIES = [
  'Obst',
  'Gemüse',
  'Getreide & Beilagen',
  'Milchprodukte',
  'Fleisch & Fisch',
  'Hülsenfrüchte',
  'Nüsse & Samen',
  'Süßigkeiten & Snacks',
  'Sonstiges',
] as const;

export type Meal = (typeof MEALS)[number];

export type Entry = {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  waterMl: number;
  meal: Meal;
  consumedOn: string;
  consumedAt: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
};

export type EntryInput = {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  waterMl: number;
  meal: Meal;
  consumedOn: string;
  consumedAt: string;
};

export type Activity = {
  id: string;
  name: string;
  calories: number;
  durationMinutes: number | null;
  performedOn: string;
  performedAt: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
};

export type ActivityInput = {
  name: string;
  calories: number;
  durationMinutes: number | null;
  performedOn: string;
  performedAt: string;
};

export type Drink = {
  id: string;
  name: string;
  amountMl: number;
  consumedOn: string;
  consumedAt: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
};

export type DrinkInput = {
  name: string;
  amountMl: number;
  consumedOn: string;
  consumedAt: string;
};

export type Food = {
  id: string;
  name: string;
  category: string;
  portion: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  waterMl: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
};

export type FoodInput = {
  name: string;
  category: string;
  portion: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  waterMl: number;
};

export type Settings = {
  displayName: string;
  dailyCalories: number;
  dailyWaterMl: number;
  updatedAt: string;
};

export type SettingsInput = {
  displayName: string;
  dailyCalories: number;
  dailyWaterMl: number;
};

export type OfflineData = {
  settings: Settings;
  entries: Entry[];
  activities: Activity[];
  drinks: Drink[];
  foods: Food[];
};

export type OfflineExport = {
  app: 'kalorien';
  version: 3;
  exportedAt: string;
  data: OfflineData;
};

export type ImportResult = {
  entries: number;
  activities: number;
  drinks: number;
  foods: number;
  settings: boolean;
};
