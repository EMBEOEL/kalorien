'use client';

import { useCallback, useEffect, useState } from 'react';
import { createDefaultSettings, offlineDatabase, upsertRecord } from '@/lib/offline-db';
import type {
  Activity,
  ActivityInput,
  Drink,
  DrinkInput,
  Entry,
  EntryInput,
  Food,
  FoodInput,
  ImportResult,
  OfflineData,
  SettingsInput,
} from '@/lib/types';

export function useOfflineData() {
  const [data, setData] = useState<OfflineData>(() => ({
    settings: createDefaultSettings(),
    entries: [],
    activities: [],
    drinks: [],
    foods: [],
  }));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      setData(await offlineDatabase.load());
      setError('');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Die lokalen Daten konnten nicht geladen werden.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function initialize() {
      try {
        const loaded = await offlineDatabase.load();
        if (active) {
          setData(loaded);
          setError('');
        }
      } catch (requestError) {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Die lokalen Daten konnten nicht geladen werden.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void initialize();
    return () => { active = false; };
  }, []);

  const saveEntry = useCallback(async (input: EntryInput, existing: Entry | null = null) => {
    const entry = await offlineDatabase.saveEntry(input, existing);
    setData((current) => ({ ...current, entries: upsertRecord(current.entries, entry) }));
    return entry;
  }, []);

  const removeEntry = useCallback(async (id: string) => {
    await offlineDatabase.deleteEntry(id);
    setData((current) => ({ ...current, entries: current.entries.filter((entry) => entry.id !== id) }));
  }, []);

  const saveActivity = useCallback(async (input: ActivityInput, existing: Activity | null = null) => {
    const activity = await offlineDatabase.saveActivity(input, existing);
    setData((current) => ({ ...current, activities: upsertRecord(current.activities, activity) }));
    return activity;
  }, []);

  const removeActivity = useCallback(async (id: string) => {
    await offlineDatabase.deleteActivity(id);
    setData((current) => ({ ...current, activities: current.activities.filter((activity) => activity.id !== id) }));
  }, []);

  const saveDrink = useCallback(async (input: DrinkInput, existing: Drink | null = null) => {
    const drink = await offlineDatabase.saveDrink(input, existing);
    setData((current) => ({ ...current, drinks: upsertRecord(current.drinks, drink) }));
    return drink;
  }, []);

  const removeDrink = useCallback(async (id: string) => {
    await offlineDatabase.deleteDrink(id);
    setData((current) => ({ ...current, drinks: current.drinks.filter((drink) => drink.id !== id) }));
  }, []);

  const saveFood = useCallback(async (input: FoodInput, existing: Food | null = null) => {
    const food = await offlineDatabase.saveFood(input, existing);
    setData((current) => ({ ...current, foods: upsertRecord(current.foods, food) }));
    return food;
  }, []);

  const removeFood = useCallback(async (id: string) => {
    await offlineDatabase.deleteFood(id);
    setData((current) => ({ ...current, foods: current.foods.filter((food) => food.id !== id) }));
  }, []);

  const saveSettings = useCallback(async (input: SettingsInput) => {
    const settings = await offlineDatabase.saveSettings(input);
    setData((current) => ({ ...current, settings }));
    return settings;
  }, []);

  const exportData = useCallback(async () => {
    const exported = await offlineDatabase.exportData();
    return JSON.stringify(exported, null, 2);
  }, []);

  const importData = useCallback(async (text: string): Promise<ImportResult> => {
    const result = await offlineDatabase.importData(text);
    await refresh();
    return result;
  }, [refresh]);

  return {
    settings: data.settings,
    entries: data.entries,
    activities: data.activities,
    drinks: data.drinks,
    foods: data.foods,
    loading,
    error,
    clearError: () => setError(''),
    refresh,
    saveEntry,
    removeEntry,
    saveActivity,
    removeActivity,
    saveDrink,
    removeDrink,
    saveFood,
    removeFood,
    saveSettings,
    exportData,
    importData,
  };
}
