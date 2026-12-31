import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { OfflineDatabase } from '@/lib/offline-db';
import type { Entry, Food, OfflineExport } from '@/lib/types';

const entryInput = {
  name: 'Haferflocken',
  calories: 350,
  protein: 12,
  carbs: 55,
  fat: 7,
  waterMl: 120,
  meal: 'breakfast' as const,
  consumedOn: '2026-01-15',
  consumedAt: '08:30',
};

const activityInput = {
  name: 'Radfahren',
  calories: 300,
  durationMinutes: 45,
  performedOn: '2026-01-15',
  performedAt: '17:00',
};

const drinkInput = {
  name: 'Wasser',
  amountMl: 500,
  consumedOn: '2026-01-15',
  consumedAt: '09:00',
};

const foodInput = {
  name: 'Apfel',
  category: 'Obst',
  portion: '1 Stück (150 g)',
  calories: 80,
  protein: 0.5,
  carbs: 20,
  fat: 0.3,
  waterMl: 120,
};

function storedEntry(id: string, calories: number, updatedAt: string): Entry {
  return {
    id,
    ...entryInput,
    calories,
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt,
  };
}

function storedFood(id: string, updatedAt: string): Food {
  return {
    id,
    ...foodInput,
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt,
  };
}

function exportWithEntries(entries: Entry[]): string {
  const exported: OfflineExport = {
    app: 'kalorien',
    version: 3,
    exportedAt: '2026-01-15T12:00:00.000Z',
    data: {
      settings: { displayName: 'Max', dailyCalories: 1800, dailyWaterMl: 2200, updatedAt: '2026-01-15T12:00:00.000Z' },
      entries,
      activities: [],
      drinks: [],
      foods: [],
    },
  };
  return JSON.stringify(exported);
}

describe('OfflineDatabase', () => {
  let databases: OfflineDatabase[];
  let names: string[];

  beforeEach(() => {
    databases = [];
    names = [];
  });

  afterEach(async () => {
    for (const database of databases) await database.close();
    for (const name of names) {
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.deleteDatabase(name);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
        request.onblocked = () => resolve();
      });
    }
  });

  function createDatabase(): OfflineDatabase {
    const name = `kalorien-test-${crypto.randomUUID()}`;
    const database = new OfflineDatabase(name);
    databases.push(database);
    names.push(name);
    return database;
  }

  it('startet mit leeren Daten und standardisierten Tageszielen', async () => {
    const data = await createDatabase().load();
    expect(data.entries).toEqual([]);
    expect(data.activities).toEqual([]);
    expect(data.drinks).toEqual([]);
    expect(data.foods).toEqual([]);
    expect(data.settings.dailyCalories).toBe(2000);
    expect(data.settings.dailyWaterMl).toBe(2000);
  });

  it('speichert, aktualisiert und löscht lokale Datensätze', async () => {
    const database = createDatabase();
    const entry = await database.saveEntry(entryInput);
    const activity = await database.saveActivity(activityInput);
    const drink = await database.saveDrink(drinkInput);
    const food = await database.saveFood(foodInput);
    await database.saveSettings({ displayName: 'Max', dailyCalories: 1800, dailyWaterMl: 2200 });

    const updated = await database.saveEntry({ ...entryInput, calories: 400 }, entry);
    const updatedFood = await database.saveFood({ ...foodInput, calories: 90 }, food);
    expect(updated.id).toBe(entry.id);
    expect(updated.calories).toBe(400);
    expect(updatedFood.calories).toBe(90);

    let data = await database.load();
    expect(data.entries).toHaveLength(1);
    expect(data.activities).toHaveLength(1);
    expect(data.drinks).toHaveLength(1);
    expect(data.foods).toHaveLength(1);
    expect(data.settings.displayName).toBe('Max');
    expect(data.settings.dailyCalories).toBe(1800);
    expect(data.settings.dailyWaterMl).toBe(2200);

    await database.deleteEntry(entry.id);
    await database.deleteActivity(activity.id);
    await database.deleteDrink(drink.id);
    await database.deleteFood(food.id);
    data = await database.load();
    expect(data.entries).toEqual([]);
    expect(data.activities).toEqual([]);
    expect(data.drinks).toEqual([]);
    expect(data.foods).toEqual([]);
  });

  it('überträgt einen vollständigen Export in eine andere Datenbank', async () => {
    const source = createDatabase();
    const target = createDatabase();
    await source.saveEntry(entryInput);
    await source.saveActivity(activityInput);
    await source.saveDrink(drinkInput);
    await source.saveFood(foodInput);
    await source.saveSettings({ displayName: 'Max', dailyCalories: 1800, dailyWaterMl: 2200 });

    const result = await target.importData(JSON.stringify(await source.exportData()));
    expect(result).toEqual({ entries: 1, activities: 1, drinks: 1, foods: 1, settings: true });
    const data = await target.load();
    expect(data.entries[0]?.name).toBe('Haferflocken');
    expect(data.entries[0]?.waterMl).toBe(120);
    expect(data.activities[0]?.name).toBe('Radfahren');
    expect(data.drinks[0]?.amountMl).toBe(500);
    expect(data.foods[0]?.name).toBe('Apfel');
    expect(data.foods[0]?.category).toBe('Obst');
    expect(data.settings.dailyWaterMl).toBe(2200);
  });

  it('führt Importe zusammen und überschreibt keine neueren Datensätze', async () => {
    const database = createDatabase();
    await database.importData(exportWithEntries([storedEntry('entry-1', 300, '2026-01-02T00:00:00.000Z')]));
    const newer = await database.importData(exportWithEntries([
      storedEntry('entry-1', 400, '2026-01-03T00:00:00.000Z'),
      storedEntry('entry-2', 250, '2026-01-03T00:00:00.000Z'),
    ]));
    expect(newer.entries).toBe(2);

    const older = await database.importData(exportWithEntries([storedEntry('entry-1', 100, '2026-01-01T00:00:00.000Z')]));
    expect(older.entries).toBe(0);
    const data = await database.load();
    expect(data.entries).toHaveLength(2);
    expect(data.entries.find((entry) => entry.id === 'entry-1')?.calories).toBe(400);
  });

  it('überträgt Löschungen und verhindert das Wiederherstellen älterer Stände', async () => {
    const source = createDatabase();
    const target = createDatabase();
    const entry = await source.saveEntry(entryInput);
    const activity = await source.saveActivity(activityInput);
    const drink = await source.saveDrink(drinkInput);
    const food = await source.saveFood(foodInput);
    const originalExport = JSON.stringify(await source.exportData());
    await target.importData(originalExport);

    await source.deleteEntry(entry.id);
    await source.deleteActivity(activity.id);
    await source.deleteDrink(drink.id);
    await source.deleteFood(food.id);
    const deletedExport = JSON.stringify(await source.exportData());
    const result = await target.importData(deletedExport);
    expect(result.entries).toBe(1);
    expect(result.activities).toBe(1);
    expect(result.drinks).toBe(1);
    expect(result.foods).toBe(1);
    expect((await target.load()).entries).toEqual([]);
    expect((await target.load()).activities).toEqual([]);
    expect((await target.load()).drinks).toEqual([]);
    expect((await target.load()).foods).toEqual([]);

    const older = await target.importData(originalExport);
    expect(older.entries).toBe(0);
    expect(older.activities).toBe(0);
    expect(older.drinks).toBe(0);
    expect(older.foods).toBe(0);
    expect((await target.load()).entries).toEqual([]);
    expect((await target.load()).activities).toEqual([]);
    expect((await target.load()).drinks).toEqual([]);
    expect((await target.load()).foods).toEqual([]);
  });

  it('migriert eine lokale Datenbank Version 1', async () => {
    const name = `kalorien-test-${crypto.randomUUID()}`;
    names.push(name);
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => {
        const database = request.result;
        database.createObjectStore('entries', { keyPath: 'id' });
        database.createObjectStore('activities', { keyPath: 'id' });
        database.createObjectStore('settings', { keyPath: 'key' });
      };
      request.onsuccess = () => {
        const database = request.result;
        const transaction = database.transaction(['entries', 'settings'], 'readwrite');
        transaction.objectStore('entries').put({ ...storedEntry('legacy-entry', 300, '2026-01-01T00:00:00.000Z'), waterMl: undefined });
        transaction.objectStore('settings').put({ key: 'preferences', displayName: 'Alt', dailyCalories: 1900, updatedAt: '2026-01-01T00:00:00.000Z' });
        transaction.oncomplete = () => {
          database.close();
          resolve();
        };
        transaction.onerror = () => reject(transaction.error);
      };
      request.onerror = () => reject(request.error);
    });

    const database = new OfflineDatabase(name);
    databases.push(database);
    const data = await database.load();
    expect(data.entries[0]?.name).toBe('Haferflocken');
    expect(data.entries[0]?.waterMl).toBe(0);
    expect(data.settings.dailyCalories).toBe(1900);
    expect(data.settings.dailyWaterMl).toBe(2000);
    expect(data.drinks).toEqual([]);
    expect(data.foods).toEqual([]);
  });

  it('weist ungültige Dateien und doppelte IDs ab', async () => {
    const database = createDatabase();
    await expect(database.importData('{')).rejects.toThrow('JSON');
    await expect(database.importData(exportWithEntries([
      storedEntry('duplicate', 100, '2026-01-01T00:00:00.000Z'),
      storedEntry('duplicate', 200, '2026-01-02T00:00:00.000Z'),
    ]))).rejects.toThrow('doppelte IDs');

    const exported = JSON.parse(exportWithEntries([])) as OfflineExport;
    exported.data.foods = [
      storedFood('duplicate-food', '2026-01-01T00:00:00.000Z'),
      storedFood('duplicate-food', '2026-01-02T00:00:00.000Z'),
    ];
    await expect(database.importData(JSON.stringify(exported))).rejects.toThrow('doppelte IDs');
  });
});
