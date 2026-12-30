import { z } from 'zod';
import { MEALS } from '@/lib/types';

export function isDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'Die E-Mail-Adresse ist zu lang.')
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Bitte gib eine gültige E-Mail-Adresse ein.');

export const registerSchema = z
  .object({
    email,
    password: z.string().min(8, 'Das Passwort muss mindestens 8 Zeichen haben.').max(128),
    displayName: z.string().trim().min(2, 'Bitte gib deinen Namen ein.').max(60),
  })
  .strict();

export const loginSchema = z
  .object({
    email,
    password: z.string().min(1, 'Bitte gib dein Passwort ein.').max(128),
  })
  .strict();

const macro = z.number().finite().min(0, 'Makros dürfen nicht negativ sein.').max(10000);

export const entrySchema = z
  .object({
    name: z.string().trim().min(1, 'Bitte gib eine Bezeichnung ein.').max(120),
    calories: z.number().int('Kalorien müssen eine ganze Zahl sein.').min(0).max(100000),
    protein: macro.default(0),
    carbs: macro.default(0),
    fat: macro.default(0),
    meal: z.enum(MEALS),
    consumedOn: z.string().refine(isDateKey, 'Bitte gib ein gültiges Datum ein.'),
    consumedAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Bitte gib eine gültige Uhrzeit ein.'),
  })
  .strict();

export const goalSchema = z
  .object({
    dailyCalories: z.number().int().min(500, 'Das Tagesziel muss mindestens 500 kcal betragen.').max(20000),
  })
  .strict();
