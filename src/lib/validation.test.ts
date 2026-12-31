import { describe, expect, it } from 'vitest';
import type { OfflineExport } from '@/lib/types';
import { activitySchema, entrySchema, isDateKey, parseOfflineExport, settingsInputSchema } from '@/lib/validation';

const validExport: OfflineExport = {
  app: 'kalorien',
  version: 1,
  exportedAt: '2026-01-15T12:00:00.000Z',
  data: {
    settings: { displayName: 'Max', dailyCalories: 2000, updatedAt: '2026-01-15T12:00:00.000Z' },
    entries: [{
      id: 'entry-1',
      name: 'Haferflocken',
      calories: 350,
      protein: 12,
      carbs: 55,
      fat: 7,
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
    meal: 'breakfast',
    consumedOn: '2026-01-15',
    consumedAt: '08:30',
  };

  it('akzeptiert einen vollständigen Eintrag', () => {
    expect(entrySchema.parse(validEntry)).toEqual(validEntry);
  });

  it('setzt fehlende Makros auf null', () => {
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
  });

  it('verwirft negative Werte, ungültige Mahlzeiten und Zeiten', () => {
    expect(entrySchema.safeParse({ ...validEntry, calories: -1 }).success).toBe(false);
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

describe('settingsInputSchema', () => {
  it('normalisiert den Namen und prüft das Kalorienziel', () => {
    expect(settingsInputSchema.parse({ displayName: '  Max  ', dailyCalories: 1800 })).toEqual({ displayName: 'Max', dailyCalories: 1800 });
    expect(settingsInputSchema.safeParse({ displayName: '', dailyCalories: 499 }).success).toBe(false);
    expect(settingsInputSchema.safeParse({ displayName: '', dailyCalories: 20001 }).success).toBe(false);
  });
});

describe('parseOfflineExport', () => {
  it('akzeptiert eine gültige Exportdatei', () => {
    expect(parseOfflineExport(JSON.stringify(validExport)).data.entries).toHaveLength(1);
    expect(parseOfflineExport(JSON.stringify(validExport)).data.activities).toHaveLength(1);
  });

  it('weist beschädigte und fremde Dateien ab', () => {
    expect(() => parseOfflineExport('{')).toThrow('JSON');
    expect(() => parseOfflineExport(JSON.stringify({ ...validExport, app: 'andere-app' }))).toThrow();
    expect(() => parseOfflineExport(JSON.stringify({ ...validExport, version: 2 }))).toThrow();
  });
});
