export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;

export type Meal = (typeof MEALS)[number];

export type Entry = {
  id: string;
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
  deletedAt?: string;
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

export type Settings = {
  displayName: string;
  dailyCalories: number;
  updatedAt: string;
};

export type SettingsInput = {
  displayName: string;
  dailyCalories: number;
};

export type OfflineData = {
  settings: Settings;
  entries: Entry[];
  activities: Activity[];
};

export type OfflineExport = {
  app: 'kalorien';
  version: 1;
  exportedAt: string;
  data: OfflineData;
};

export type ImportResult = {
  entries: number;
  activities: number;
  settings: boolean;
};
