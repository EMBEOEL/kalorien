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
  OfflineExport,
  Settings,
  SettingsInput,
} from '@/lib/types';
import {
  activitySchema,
  drinkSchema,
  entrySchema,
  foodSchema,
  parseOfflineExport,
  settingsInputSchema,
} from '@/lib/validation';

const DATABASE_NAME = 'kalorien-offline';
const DATABASE_VERSION = 3;
const SETTINGS_KEY = 'preferences';
const STORES = ['entries', 'activities', 'drinks', 'foods', 'settings'] as const;

type StoreName = (typeof STORES)[number];
type SettingsRecord = Omit<Settings, 'dailyWaterMl'> & { dailyWaterMl?: number; key: typeof SETTINGS_KEY };

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Der Datenbankzugriff ist fehlgeschlagen.'));
  });
}

function transactionResult(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Die Datenbankänderung ist fehlgeschlagen.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Die Datenbankänderung wurde abgebrochen.'));
  });
}

function upsertRecord<T extends { id: string }>(records: T[], record: T): T[] {
  const exists = records.some((item) => item.id === record.id);
  return exists ? records.map((item) => item.id === record.id ? record : item) : [...records, record];
}

function assertUniqueIds(records: { id: string }[], label: string): void {
  const ids = new Set<string>();
  for (const record of records) {
    if (ids.has(record.id)) throw new Error(`Die Importdatei enthält doppelte IDs bei ${label}.`);
    ids.add(record.id);
  }
}

export function createDefaultSettings(): Settings {
  return { displayName: '', dailyCalories: 2000, dailyWaterMl: 2000, updatedAt: new Date().toISOString() };
}

function nextTimestamp(previous?: string): string {
  const previousTime = previous ? Date.parse(previous) : 0;
  return new Date(Math.max(Date.now(), previousTime + 1)).toISOString();
}

export class OfflineDatabase {
  private databasePromise: Promise<IDBDatabase> | null = null;

  constructor(private readonly name = DATABASE_NAME) {}

  private open(): Promise<IDBDatabase> {
    if (!this.databasePromise) {
      this.databasePromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(this.name, DATABASE_VERSION);
        request.onupgradeneeded = () => {
          const database = request.result;
          if (!database.objectStoreNames.contains('entries')) {
            database.createObjectStore('entries', { keyPath: 'id' });
          }
          if (!database.objectStoreNames.contains('activities')) {
            database.createObjectStore('activities', { keyPath: 'id' });
          }
          if (!database.objectStoreNames.contains('drinks')) {
            database.createObjectStore('drinks', { keyPath: 'id' });
          }
          if (!database.objectStoreNames.contains('foods')) {
            database.createObjectStore('foods', { keyPath: 'id' });
          }
          if (!database.objectStoreNames.contains('settings')) {
            database.createObjectStore('settings', { keyPath: 'key' });
          }
        };
        request.onsuccess = () => {
          const database = request.result;
          database.onversionchange = () => database.close();
          resolve(database);
        };
        request.onerror = () => reject(request.error ?? new Error('Die lokale Datenbank konnte nicht geöffnet werden.'));
        request.onblocked = () => reject(new Error('Die lokale Datenbank ist in einem anderen Tab blockiert.'));
      });
    }
    return this.databasePromise;
  }

  private async readAll<T>(store: StoreName): Promise<T[]> {
    const database = await this.open();
    return requestResult(database.transaction(store, 'readonly').objectStore(store).getAll() as IDBRequest<T[]>);
  }

  private async readSettings(): Promise<Settings | null> {
    const database = await this.open();
    const record = await requestResult(
      database.transaction('settings', 'readonly').objectStore('settings').get(SETTINGS_KEY) as IDBRequest<SettingsRecord | undefined>,
    );
    if (!record) return null;
    return {
      displayName: record.displayName,
      dailyCalories: record.dailyCalories,
      dailyWaterMl: record.dailyWaterMl ?? 2000,
      updatedAt: record.updatedAt,
    };
  }

  private async writeRecord<T>(store: StoreName, record: T): Promise<void> {
    const database = await this.open();
    const transaction = database.transaction(store, 'readwrite');
    const completion = transactionResult(transaction);
    transaction.objectStore(store).put(record);
    await completion;
  }

  private async markDeleted<T extends { updatedAt: string; deletedAt?: string }>(store: 'entries' | 'activities' | 'drinks' | 'foods', id: string): Promise<void> {
    const database = await this.open();
    const transaction = database.transaction(store, 'readwrite');
    const completion = transactionResult(transaction);
    try {
      const objectStore = transaction.objectStore(store);
      const existing = await requestResult(objectStore.get(id) as IDBRequest<T | undefined>);
      if (existing) {
        const now = nextTimestamp(existing.updatedAt);
        objectStore.put({ ...existing, deletedAt: now, updatedAt: now });
      }
      await completion;
    } catch (error) {
      try {
        transaction.abort();
      } catch {
        void 0;
      }
      await completion.catch(() => undefined);
      throw error;
    }
  }

  async load(): Promise<OfflineData> {
    const [entries, activities, drinks, foods, settings] = await Promise.all([
      this.readAll<Entry>('entries'),
      this.readAll<Activity>('activities'),
      this.readAll<Drink>('drinks'),
      this.readAll<Food>('foods'),
      this.readSettings(),
    ]);
    return {
      entries: entries.filter((entry) => !entry.deletedAt).map((entry) => ({ ...entry, waterMl: entry.waterMl ?? 0 })),
      activities: activities.filter((activity) => !activity.deletedAt),
      drinks: drinks.filter((drink) => !drink.deletedAt),
      foods: foods.filter((food) => !food.deletedAt),
      settings: settings ?? createDefaultSettings(),
    };
  }

  async saveEntry(input: EntryInput, existing: Entry | null = null): Promise<Entry> {
    const parsed = entrySchema.parse(input);
    const now = nextTimestamp(existing?.updatedAt);
    const entry: Entry = existing
      ? { ...existing, ...parsed, updatedAt: now }
      : { id: crypto.randomUUID(), ...parsed, createdAt: now, updatedAt: now };
    await this.writeRecord('entries', entry);
    return entry;
  }

  async deleteEntry(id: string): Promise<void> {
    await this.markDeleted<Entry>('entries', id);
  }

  async saveActivity(input: ActivityInput, existing: Activity | null = null): Promise<Activity> {
    const parsed = activitySchema.parse(input);
    const now = nextTimestamp(existing?.updatedAt);
    const activity: Activity = existing
      ? { ...existing, ...parsed, updatedAt: now }
      : { id: crypto.randomUUID(), ...parsed, createdAt: now, updatedAt: now };
    await this.writeRecord('activities', activity);
    return activity;
  }

  async deleteActivity(id: string): Promise<void> {
    await this.markDeleted<Activity>('activities', id);
  }

  async saveDrink(input: DrinkInput, existing: Drink | null = null): Promise<Drink> {
    const parsed = drinkSchema.parse(input);
    const now = nextTimestamp(existing?.updatedAt);
    const drink: Drink = existing
      ? { ...existing, ...parsed, updatedAt: now }
      : { id: crypto.randomUUID(), ...parsed, createdAt: now, updatedAt: now };
    await this.writeRecord('drinks', drink);
    return drink;
  }

  async deleteDrink(id: string): Promise<void> {
    await this.markDeleted<Drink>('drinks', id);
  }

  async saveFood(input: FoodInput, existing: Food | null = null): Promise<Food> {
    const parsed = foodSchema.parse(input);
    const now = nextTimestamp(existing?.updatedAt);
    const food: Food = existing
      ? { ...existing, ...parsed, updatedAt: now }
      : { id: crypto.randomUUID(), ...parsed, createdAt: now, updatedAt: now };
    await this.writeRecord('foods', food);
    return food;
  }

  async deleteFood(id: string): Promise<void> {
    await this.markDeleted<Food>('foods', id);
  }

  async saveSettings(input: SettingsInput): Promise<Settings> {
    const parsed = settingsInputSchema.parse(input);
    const previous = await this.readSettings();
    const settings: Settings = { ...parsed, updatedAt: nextTimestamp(previous?.updatedAt) };
    await this.writeRecord('settings', { ...settings, key: SETTINGS_KEY });
    return settings;
  }

  async exportData(): Promise<OfflineExport> {
    const [entries, activities, drinks, foods, settings] = await Promise.all([
      this.readAll<Entry>('entries'),
      this.readAll<Activity>('activities'),
      this.readAll<Drink>('drinks'),
      this.readAll<Food>('foods'),
      this.readSettings(),
    ]);
    return {
      app: 'kalorien',
      version: 3,
      exportedAt: new Date().toISOString(),
      data: {
        entries: entries.map((entry) => ({ ...entry, waterMl: entry.waterMl ?? 0 })),
        activities,
        drinks,
        foods,
        settings: settings ?? createDefaultSettings(),
      },
    };
  }

  async importData(text: string): Promise<ImportResult> {
    const imported = parseOfflineExport(text).data;
    assertUniqueIds(imported.entries, 'Einträgen');
    assertUniqueIds(imported.activities, 'Aktivitäten');
    assertUniqueIds(imported.drinks, 'Getränken');
    assertUniqueIds(imported.foods, 'Lebensmitteln');

    const database = await this.open();
    const transaction = database.transaction([...STORES], 'readwrite');
    const completion = transactionResult(transaction);

    try {
      const [existingEntries, existingActivities, existingDrinks, existingFoods, existingSettings] = await Promise.all([
        requestResult(transaction.objectStore('entries').getAll() as IDBRequest<Entry[]>),
        requestResult(transaction.objectStore('activities').getAll() as IDBRequest<Activity[]>),
        requestResult(transaction.objectStore('drinks').getAll() as IDBRequest<Drink[]>),
        requestResult(transaction.objectStore('foods').getAll() as IDBRequest<Food[]>),
        requestResult(transaction.objectStore('settings').get(SETTINGS_KEY) as IDBRequest<SettingsRecord | undefined>),
      ]);
      const entryMap = new Map(existingEntries.map((entry) => [entry.id, entry]));
      const activityMap = new Map(existingActivities.map((activity) => [activity.id, activity]));
      const drinkMap = new Map(existingDrinks.map((drink) => [drink.id, drink]));
      const foodMap = new Map(existingFoods.map((food) => [food.id, food]));
      const result: ImportResult = { entries: 0, activities: 0, drinks: 0, foods: 0, settings: false };

      for (const entry of imported.entries) {
        const current = entryMap.get(entry.id);
        if (!current || Date.parse(entry.updatedAt) > Date.parse(current.updatedAt)) {
          transaction.objectStore('entries').put(entry);
          result.entries += 1;
        }
      }
      for (const activity of imported.activities) {
        const current = activityMap.get(activity.id);
        if (!current || Date.parse(activity.updatedAt) > Date.parse(current.updatedAt)) {
          transaction.objectStore('activities').put(activity);
          result.activities += 1;
        }
      }
      for (const drink of imported.drinks) {
        const current = drinkMap.get(drink.id);
        if (!current || Date.parse(drink.updatedAt) > Date.parse(current.updatedAt)) {
          transaction.objectStore('drinks').put(drink);
          result.drinks += 1;
        }
      }
      for (const food of imported.foods) {
        const current = foodMap.get(food.id);
        if (!current || Date.parse(food.updatedAt) > Date.parse(current.updatedAt)) {
          transaction.objectStore('foods').put(food);
          result.foods += 1;
        }
      }
      if (!existingSettings || Date.parse(imported.settings.updatedAt) > Date.parse(existingSettings.updatedAt)) {
        transaction.objectStore('settings').put({ ...imported.settings, key: SETTINGS_KEY });
        result.settings = true;
      }

      await completion;
      return result;
    } catch (error) {
      try {
        transaction.abort();
      } catch {
        void 0;
      }
      await completion.catch(() => undefined);
      throw error;
    }
  }

  async close(): Promise<void> {
    if (!this.databasePromise) return;
    const database = await this.databasePromise;
    database.close();
    this.databasePromise = null;
  }
}

export const offlineDatabase = new OfflineDatabase();
export { upsertRecord };
