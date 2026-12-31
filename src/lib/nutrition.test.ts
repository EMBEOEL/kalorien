import { describe, expect, it } from 'vitest';
import { lastDateKeys, shiftDateKey, toDateKey } from '@/lib/date';
import { calculateRemainingCalories, calculateRemainingWater, calculateTotals, formatMacro } from '@/lib/nutrition';
import type { Entry } from '@/lib/types';

function entry(calories: number, protein: number, carbs: number, fat: number): Entry {
  return {
    id: `entry-${calories}`,
    name: 'Test',
    calories,
    protein,
    carbs,
    fat,
    waterMl: 0,
    meal: 'lunch',
    consumedOn: '2026-01-15',
    consumedAt: '12:00',
    createdAt: '2026-01-15T12:00:00.000Z',
    updatedAt: '2026-01-15T12:00:00.000Z',
  };
}

describe('Datumsfunktionen', () => {
  it('formatiert lokale Kalenderdaten ohne Zeitzone-Offset', () => {
    expect(toDateKey(new Date(2026, 0, 2, 23, 30))).toBe('2026-01-02');
  });

  it('wechselt korrekt über Monatsgrenzen', () => {
    expect(shiftDateKey('2026-03-01', -1)).toBe('2026-02-28');
    expect(shiftDateKey('2024-02-28', 1)).toBe('2024-02-29');
  });

  it('erstellt eine chronologische Datumsliste', () => {
    expect(lastDateKeys(3, '2026-01-03')).toEqual(['2026-01-01', '2026-01-02', '2026-01-03']);
  });
});

describe('Nährwertfunktionen', () => {
  it('summiert Kalorien und Makros', () => {
    expect(calculateTotals([entry(300, 20, 30, 10), entry(450, 25.5, 40, 15)])).toEqual({
      calories: 750,
      protein: 45.5,
      carbs: 70,
      fat: 25,
    });
  });

  it('berechnet Bedarf minus Verzehr plus Training', () => {
    expect(calculateRemainingCalories(2000, 1800, 200)).toBe(400);
    expect(calculateRemainingCalories(2000, 2300, 100)).toBe(-200);
    expect(calculateRemainingCalories(2000, 2300, 300)).toBe(0);
  });

  it('berechnet Wasserziel minus Getränke und Lebensmittel-Flüssigkeit', () => {
    expect(calculateRemainingWater(2000, 500, 300)).toBe(1200);
    expect(calculateRemainingWater(2000, 1800, 400)).toBe(-200);
    expect(calculateRemainingWater(2000, 1500, 500)).toBe(0);
  });

  it('formatiert ganze und gebrochene Makrowerte', () => {
    expect(formatMacro(20)).toBe('20 g');
    expect(formatMacro(20.25)).toBe('20.3 g');
  });
});
