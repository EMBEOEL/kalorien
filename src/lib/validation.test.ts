import { describe, expect, it } from 'vitest';
import type { OfflineExport } from '@/lib/types';
import { activitySchema, drinkSchema, entrySchema, foodSchema, isDateKey, parseOfflineExport, settingsInputSchema } from '@/lib/validation';

const validExport: OfflineExport = {
  app: 'kalorien',
  version: 3,
  exportedAt: '2026-01-15T12:00:00.000Z',
  data: {
    settings: { displayName: 'Max', dailyCalories: 2000, dailyWaterMl: 2500, updatedAt: '2026-01-15T12:00:00.000Z' },
    entries: [{
      id: 'entry-1',
      name: 'Haferflocken',
      calories: 350,
      protein: 12,
      carbs: 55,
      fat: 7,
      waterMl: 150,
      meal: 'breakfast',
      consumedOn: '2026-01-15',
      consumedAt: '08:30',
      createdAt: '2026-01-15T08:30:00.000Z',
      updatedAt: '2026-01-15T08:30:00.000Z',
    }],
    activities: [{
      id: 'activity-1',
      name: 'Radfahren',
      calories: 300,
      durationMinutes: 45,
      performedOn: '2026-01-15',
      performedAt: '17:00',
      createdAt: '2026-01-15T17:00:00.000Z',
      updatedAt: '2026-01-15T17:00:00.000Z',
    }],
    drinks: [{
      id: 'drink-1',
      name: 'Wasser',
      amountMl: 500,
      consumedOn: '2026-01-15',
      consumedAt: '09:00',
      createdAt: '2026-01-15T09:00:00.000Z',
      updatedAt: '2026-01-15T09:00:00.000Z',
    }],
    foods: [{
      id: 'food-1',
      name: 'Apfel',
      category: 'Obst',
      portion: '1 Stück (150 g)',
      calories: 80,
      protein: 0.5,
      carbs: 20,
      fat: 0.3,
      waterMl: 120,
      createdAt: '2026-01-15T10:00:00.000Z',
      updatedAt: '2026-01-15T10:00:00.000Z',
    }],
  },
};

describe('isDateKey', () => {
  it('akzeptiert gültige Kalenderdaten einschließlich Schalttag', () => {
    expect(isDateKey('2024-02-29')).toBe(true);
    expect(isDateKey('2026-12-31')).toBe(true);
  });

  it('lehnt ungültige Daten und Formate ab', () => {
    expect(isDateKey('2023-02-29')).toBe(false);
    expect(isDateKey('2026-13-01')).toBe(false);
    expect(isDateKey('01.01.2026')).toBe(false);
  });
});

describe('entrySchema', () => {
  const validEntry = {
    name: 'Haferflocken mit Beeren',
    calories: 420,
    protein: 14,
    carbs: 62,
    fat: 11,
    waterMl: 200,
    meal: 'breakfast',
    consumedOn: '2026-01-15',
    consumedAt: '08:30',
  };

  it('akzeptiert einen vollständigen Eintrag', () => {
    expect(entrySchema.parse(validEntry)).toEqual(validEntry);
  });

  it('setzt fehlende Makros und Flüssigkeit auf null', () => {
    const result = entrySchema.parse({
      name: validEntry.name,
      calories: validEntry.calories,
      meal: validEntry.meal,
      consumedOn: validEntry.consumedOn,
      consumedAt: validEntry.consumedAt,
    });
    expect(result.protein).toBe(0);
    expect(result.carbs).toBe(0);
    expect(result.fat).toBe(0);
    expect(result.waterMl).toBe(0);
  });

  it('verwirft negative Werte, ungültige Mahlzeiten und Zeiten', () => {
    expect(entrySchema.safeParse({ ...validEntry, calories: -1 }).success).toBe(false);
    expect(entrySchema.safeParse({ ...validEntry, waterMl: -1 }).success).toBe(false);
    expect(entrySchema.safeParse({ ...validEntry, meal: 'brunch' }).success).toBe(false);
    expect(entrySchema.safeParse({ ...validEntry, consumedAt: '25:70' }).success).toBe(false);
    expect(entrySchema.safeParse({ ...validEntry, consumedOn: '2026-02-30' }).success).toBe(false);
  });
});

describe('activitySchema', () => {
  it('akzeptiert Training mit und ohne Dauer', () => {
    expect(activitySchema.parse({ name: 'Schwimmen', calories: 400, durationMinutes: 30, performedOn: '2026-01-15', performedAt: '18:00' }).durationMinutes).toBe(30);
    expect(activitySchema.parse({ name: 'Spazieren', calories: 150, performedOn: '2026-01-15', performedAt: '18:00' }).durationMinutes).toBeNull();
  });

  it('verwirft ungültige Trainingswerte', () => {
    expect(activitySchema.safeParse({ name: '', calories: 100, performedOn: '2026-01-15', performedAt: '18:00' }).success).toBe(false);
    expect(activitySchema.safeParse({ name: 'Laufen', calories: -1, performedOn: '2026-01-15', performedAt: '18:00' }).success).toBe(false);
    expect(activitySchema.safeParse({ name: 'Laufen', calories: 100, durationMinutes: 0, performedOn: '2026-01-15', performedAt: '18:00' }).success).toBe(false);
  });
});

describe('drinkSchema', () => {
  it('akzeptiert ein Getränk mit Menge', () => {
    expect(drinkSchema.parse({ name: 'Wasser', amountMl: 500, consumedOn: '2026-01-15', consumedAt: '09:00' }).amountMl).toBe(500);
  });

  it('verwirft leere Namen und ungültige Mengen', () => {
    expect(drinkSchema.safeParse({ name: '', amountMl: 500, consumedOn: '2026-01-15', consumedAt: '09:00' }).success).toBe(false);
    expect(drinkSchema.safeParse({ name: 'Wasser', amountMl: 0, consumedOn: '2026-01-15', consumedAt: '09:00' }).success).toBe(false);
  });
});

describe('foodSchema', () => {
  const validFood = {
    name: 'Apfel',
    category: 'Obst',
    portion: '1 Stück (150 g)',
    calories: 80,
    protein: 0.5,
    carbs: 20,
    fat: 0.3,
    waterMl: 120,
  };

  it('akzeptiert eine vollständige Lebensmittelvorlage', () => {
    expect(foodSchema.parse(validFood)).toEqual(validFood);
  });

  it('setzt fehlende Makros und Wasserwerte auf null', () => {
    const result = foodSchema.parse({ name: 'Reis', category: 'Getreide & Beilagen', portion: '100 g', calories: 130 });
    expect(result.protein).toBe(0);
    expect(result.carbs).toBe(0);
    expect(result.fat).toBe(0);
    expect(result.waterMl).toBe(0);
  });

  it('verwirft fehlende Kategorien, Portionen und negative Werte', () => {
    expect(foodSchema.safeParse({ ...validFood, category: '' }).success).toBe(false);
    expect(foodSchema.safeParse({ ...validFood, portion: '' }).success).toBe(false);
    expect(foodSchema.safeParse({ ...validFood, waterMl: -1 }).success).toBe(false);
  });
});

describe('settingsInputSchema', () => {
  it('normalisiert den Namen und prüft beide Tagesziele', () => {
    expect(settingsInputSchema.parse({ displayName: '  Max  ', dailyCalories: 1800, dailyWaterMl: 2200 })).toEqual({ displayName: 'Max', dailyCalories: 1800, dailyWaterMl: 2200 });
    expect(settingsInputSchema.safeParse({ displayName: '', dailyCalories: 499, dailyWaterMl: 2000 }).success).toBe(false);
    expect(settingsInputSchema.safeParse({ displayName: '', dailyCalories: 2000, dailyWaterMl: 99 }).success).toBe(false);
    expect(settingsInputSchema.safeParse({ displayName: '', dailyCalories: 2000, dailyWaterMl: 10001 }).success).toBe(false);
  });
});

describe('parseOfflineExport', () => {
  it('akzeptiert eine gültige Exportdatei Version 3', () => {
    const parsed = parseOfflineExport(JSON.stringify(validExport));
    expect(parsed.version).toBe(3);
    expect(parsed.data.entries).toHaveLength(1);
    expect(parsed.data.activities).toHaveLength(1);
    expect(parsed.data.drinks).toHaveLength(1);
    expect(parsed.data.foods).toHaveLength(1);
  });

  it('migriert eine Exportdatei Version 2', () => {
    const previous = {
      app: 'kalorien',
      version: 2,
      exportedAt: validExport.exportedAt,
      data: {
        settings: validExport.data.settings,
        entries: validExport.data.entries,
        activities: validExport.data.activities,
        drinks: validExport.data.drinks,
      },
    };
    const parsed = parseOfflineExport(JSON.stringify(previous));
    expect(parsed.version).toBe(3);
    expect(parsed.data.drinks).toHaveLength(1);
    expect(parsed.data.foods).toEqual([]);
  });

  it('migriert eine Exportdatei Version 1', () => {
    const legacy = {
      app: 'kalorien',
      version: 1,
      exportedAt: validExport.exportedAt,
      data: {
        settings: { displayName: 'Max', dailyCalories: 2000, updatedAt: validExport.data.settings.updatedAt },
        entries: validExport.data.entries.map((entry) => ({ ...entry, waterMl: undefined })),
        activities: validExport.data.activities,
      },
    };
    const parsed = parseOfflineExport(JSON.stringify(legacy));
    expect(parsed.version).toBe(3);
    expect(parsed.data.settings.dailyWaterMl).toBe(2000);
    expect(parsed.data.entries[0]?.waterMl).toBe(0);
    expect(parsed.data.drinks).toEqual([]);
    expect(parsed.data.foods).toEqual([]);
  });

  it('weist beschädigte und fremde Dateien ab', () => {
    expect(() => parseOfflineExport('{')).toThrow('JSON');
    expect(() => parseOfflineExport(JSON.stringify({ ...validExport, app: 'andere-app' }))).toThrow();
    expect(() => parseOfflineExport(JSON.stringify({ ...validExport, version: 4 }))).toThrow();
  });
});
