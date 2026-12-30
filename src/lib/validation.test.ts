import { describe, expect, it } from 'vitest';
import { entrySchema, goalSchema, isDateKey, registerSchema } from '@/lib/validation';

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

describe('registerSchema', () => {
  it('normalisiert E-Mail-Adresse und Namen', () => {
    const result = registerSchema.parse({
      email: '  MAX@BEISPIEL.DE ',
      password: 'sicheres-passwort',
      displayName: '  Max Mustermann  ',
    });
    expect(result.email).toBe('max@beispiel.de');
    expect(result.displayName).toBe('Max Mustermann');
  });

  it('verwirft zu kurze Passwörter und ungültige E-Mail-Adressen', () => {
    expect(registerSchema.safeParse({ email: 'max@beispiel.de', password: 'kurz', displayName: 'Max' }).success).toBe(false);
    expect(registerSchema.safeParse({ email: 'keine-email', password: 'sicheres-passwort', displayName: 'Max' }).success).toBe(false);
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
    const withoutMacros = {
      name: validEntry.name,
      calories: validEntry.calories,
      meal: validEntry.meal,
      consumedOn: validEntry.consumedOn,
      consumedAt: validEntry.consumedAt,
    };
    const result = entrySchema.parse(withoutMacros);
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

describe('goalSchema', () => {
  it('akzeptiert die definierten Grenzen', () => {
    expect(goalSchema.parse({ dailyCalories: 500 }).dailyCalories).toBe(500);
    expect(goalSchema.parse({ dailyCalories: 20000 }).dailyCalories).toBe(20000);
  });

  it('verwirft Werte außerhalb des Bereichs', () => {
    expect(goalSchema.safeParse({ dailyCalories: 499 }).success).toBe(false);
    expect(goalSchema.safeParse({ dailyCalories: 20001 }).success).toBe(false);
    expect(goalSchema.safeParse({ dailyCalories: 2000.5 }).success).toBe(false);
  });
});
