import { z } from 'zod';
import { MEALS } from '@/lib/types';

export function isDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const timestamp = z.string().refine((value) => !Number.isNaN(Date.parse(value)), 'Ungültiger Zeitstempel.');
const identifier = z.string().min(1).max(100);
const macro = z.number().finite().min(0, 'Makros dürfen nicht negativ sein.').max(10000);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Bitte gib eine gültige Uhrzeit ein.');
const date = z.string().refine(isDateKey, 'Bitte gib ein gültiges Datum ein.');

export const entrySchema = z
  .object({
    name: z.string().trim().min(1, 'Bitte gib eine Bezeichnung ein.').max(120),
    calories: z.number().int('Kalorien müssen eine ganze Zahl sein.').min(0).max(100000),
    protein: macro.default(0),
    carbs: macro.default(0),
    fat: macro.default(0),
    meal: z.enum(MEALS),
    consumedOn: date,
    consumedAt: time,
  })
  .strict();

export const storedEntrySchema = entrySchema.extend({
  id: identifier,
  createdAt: timestamp,
  updatedAt: timestamp,
  deletedAt: timestamp.optional(),
});

export const activitySchema = z
  .object({
    name: z.string().trim().min(1, 'Bitte gib eine Sportart ein.').max(120),
    calories: z.number().int('Kalorien müssen eine ganze Zahl sein.').min(0).max(100000),
    durationMinutes: z.number().int().min(1).max(1440).nullable().default(null),
    performedOn: date,
    performedAt: time,
  })
  .strict();

export const storedActivitySchema = activitySchema.extend({
  id: identifier,
  createdAt: timestamp,
  updatedAt: timestamp,
  deletedAt: timestamp.optional(),
});

export const settingsInputSchema = z
  .object({
    displayName: z.string().trim().max(60).default(''),
    dailyCalories: z.number().int().min(500, 'Das Tagesziel muss mindestens 500 kcal betragen.').max(20000),
  })
  .strict();

export const settingsSchema = settingsInputSchema.extend({ updatedAt: timestamp });

export const goalSchema = z
  .object({
    dailyCalories: z.number().int().min(500, 'Das Tagesziel muss mindestens 500 kcal betragen.').max(20000),
  })
  .strict();

export const offlineDataSchema = z
  .object({
    settings: settingsSchema,
    entries: z.array(storedEntrySchema).max(100000),
    activities: z.array(storedActivitySchema).max(100000),
  })
  .strict();

export const offlineExportSchema = z
  .object({
    app: z.literal('kalorien'),
    version: z.literal(1),
    exportedAt: timestamp,
    data: offlineDataSchema,
  })
  .strict();

export function parseOfflineExport(text: string) {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('Die Datei enthält kein gültiges JSON.');
  }
  const parsed = offlineExportSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Die Importdatei ist ungültig.');
  }
  return parsed.data;
}
