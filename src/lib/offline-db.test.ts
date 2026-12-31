import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { OfflineDatabase } from '@/lib/offline-db';
import type { Entry, OfflineExport } from '@/lib/types';

const entryInput = {
  name: 'Haferflocken',
  calories: 350,
  protein: 12,
  carbs: 55,
  fat: 7,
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

function storedEntry(id: string, calories: number, updatedAt: string): Entry {
  return {
    id,
    ...entryInput,
    calories,
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt,
  };
}

function exportWithEntries(entries: Entry[]): string {
  const exported: OfflineExport = {
    app: 'kalorien',
    version: 1,
    exportedAt: '2026-01-15T12:00:00.000Z',
    data: {
      settings: { displayName: 'Max', dailyCalories: 1800, updatedAt: '2026-01-15T12:00:00.000Z' },
      entries,
      activities: [],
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

  it('startet mit leeren Daten und einem Standardziel', async () => {
    const data = await createDatabase().load();
    expect(data.entries).toEqual([]);
    expect(data.activities).toEqual([]);
    expect(data.settings.dailyCalories).toBe(2000);
  });

  it('speichert, aktualisiert und löscht lokale Datensätze', async () => {
    const database = createDatabase();
    const entry = await database.saveEntry(entryInput);
    const activity = await database.saveActivity(activityInput);
    await database.saveSettings({ displayName: 'Max', dailyCalories: 1800 });

    const updated = await database.saveEntry({ ...entryInput, calories: 400 }, entry);
    expect(updated.id).toBe(entry.id);
    expect(updated.calories).toBe(400);

    let data = await database.load();
    expect(data.entries).toHaveLength(1);
    expect(data.activities).toHaveLength(1);
    expect(data.settings.displayName).toBe('Max');
    expect(data.settings.dailyCalories).toBe(1800);

    await database.deleteEntry(entry.id);
    await database.deleteActivity(activity.id);
    data = await database.load();
    expect(data.entries).toEqual([]);
    expect(data.activities).toEqual([]);
  });

  it('überträgt einen vollständigen Export in eine andere Datenbank', async () => {
    const source = createDatabase();
    const target = createDatabase();
    await source.saveEntry(entryInput);
    await source.saveActivity(activityInput);
    await source.saveSettings({ displayName: 'Max', dailyCalories: 1800 });

    const result = await target.importData(JSON.stringify(await source.exportData()));
    expect(result).toEqual({ entries: 1, activities: 1, settings: true });
    const data = await target.load();
    expect(data.entries[0]?.name).toBe('Haferflocken');
    expect(data.activities[0]?.name).toBe('Radfahren');
    expect(data.settings.dailyCalories).toBe(1800);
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
    const originalExport = JSON.stringify(await source.exportData());
    await target.importData(originalExport);

    await source.deleteEntry(entry.id);
    await source.deleteActivity(activity.id);
    const deletedExport = JSON.stringify(await source.exportData());
    const result = await target.importData(deletedExport);
    expect(result.entries).toBe(1);
    expect(result.activities).toBe(1);
    expect((await target.load()).entries).toEqual([]);
    expect((await target.load()).activities).toEqual([]);

    const older = await target.importData(originalExport);
    expect(older.entries).toBe(0);
    expect(older.activities).toBe(0);
    expect((await target.load()).entries).toEqual([]);
    expect((await target.load()).activities).toEqual([]);
  });

  it('weist ungültige Dateien und doppelte IDs ab', async () => {
    const database = createDatabase();
    await expect(database.importData('{')).rejects.toThrow('JSON');
    await expect(database.importData(exportWithEntries([
      storedEntry('duplicate', 100, '2026-01-01T00:00:00.000Z'),
      storedEntry('duplicate', 200, '2026-01-02T00:00:00.000Z'),
    ]))).rejects.toThrow('doppelte IDs');
  });
});
