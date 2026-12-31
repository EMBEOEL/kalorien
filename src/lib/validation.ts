import { z } from 'zod';
import { MEALS, type OfflineExport } from '@/lib/types';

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
    waterMl: z.number().int().min(0).max(10000).default(0),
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

export const drinkSchema = z
  .object({
    name: z.string().trim().min(1, 'Bitte gib ein Getränk ein.').max(120),
    amountMl: z.number().int('Die Menge muss eine ganze Zahl sein.').min(1).max(10000),
    consumedOn: date,
    consumedAt: time,
  })
  .strict();

export const storedDrinkSchema = drinkSchema.extend({
  id: identifier,
  createdAt: timestamp,
  updatedAt: timestamp,
  deletedAt: timestamp.optional(),
});

export const foodSchema = z
  .object({
    name: z.string().trim().min(1, 'Bitte gib ein Lebensmittel ein.').max(120),
    category: z.string().trim().min(1, 'Bitte wähle eine Kategorie.').max(60),
    portion: z.string().trim().min(1, 'Bitte gib eine Portionsbezeichnung ein.').max(80),
    calories: z.number().int('Kalorien müssen eine ganze Zahl sein.').min(0).max(100000),
    protein: macro.default(0),
    carbs: macro.default(0),
    fat: macro.default(0),
    waterMl: z.number().int().min(0).max(10000).default(0),
  })
  .strict();

export const storedFoodSchema = foodSchema.extend({
  id: identifier,
  createdAt: timestamp,
  updatedAt: timestamp,
  deletedAt: timestamp.optional(),
});

export const settingsInputSchema = z
  .object({
    displayName: z.string().trim().max(60).default(''),
    dailyCalories: z.number().int().min(500, 'Das Tagesziel muss mindestens 500 kcal betragen.').max(20000),
    dailyWaterMl: z.number().int().min(100, 'Das Wasserziel muss mindestens 100 ml betragen.').max(10000),
  })
  .strict();

export const settingsSchema = settingsInputSchema.extend({ updatedAt: timestamp });
const legacySettingsSchema = settingsInputSchema.omit({ dailyWaterMl: true }).extend({ updatedAt: timestamp });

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
    drinks: z.array(storedDrinkSchema).max(100000),
    foods: z.array(storedFoodSchema).max(100000),
  })
  .strict();

const offlineDataV2Schema = z
  .object({
    settings: settingsSchema,
    entries: z.array(storedEntrySchema).max(100000),
    activities: z.array(storedActivitySchema).max(100000),
    drinks: z.array(storedDrinkSchema).max(100000),
  })
  .strict();

const legacyOfflineDataSchema = z
  .object({
    settings: legacySettingsSchema,
    entries: z.array(storedEntrySchema).max(100000),
    activities: z.array(storedActivitySchema).max(100000),
  })
  .strict();

export const offlineExportSchema = z
  .object({
    app: z.literal('kalorien'),
    version: z.literal(3),
    exportedAt: timestamp,
    data: offlineDataSchema,
  })
  .strict();

const offlineExportV2Schema = z
  .object({
    app: z.literal('kalorien'),
    version: z.literal(2),
    exportedAt: timestamp,
    data: offlineDataV2Schema,
  })
  .strict();

const legacyOfflineExportSchema = z
  .object({
    app: z.literal('kalorien'),
    version: z.literal(1),
    exportedAt: timestamp,
    data: legacyOfflineDataSchema,
  })
  .strict();

export function parseOfflineExport(text: string): OfflineExport {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('Die Datei enthält kein gültiges JSON.');
  }

  const version = typeof json === 'object' && json !== null && 'version' in json ? json.version : undefined;
  if (version === 1) {
    const legacy = legacyOfflineExportSchema.safeParse(json);
    if (!legacy.success) {
      throw new Error(legacy.error.issues[0]?.message ?? 'Die Importdatei Version 1 ist ungültig.');
    }
    return {
      app: 'kalorien',
      version: 3,
      exportedAt: legacy.data.exportedAt,
      data: {
        settings: { ...legacy.data.data.settings, dailyWaterMl: 2000 },
        entries: legacy.data.data.entries,
        activities: legacy.data.data.activities,
        drinks: [],
        foods: [],
      },
    };
  }

  if (version === 2) {
    const previous = offlineExportV2Schema.safeParse(json);
    if (!previous.success) {
      throw new Error(previous.error.issues[0]?.message ?? 'Die Importdatei Version 2 ist ungültig.');
    }
    return {
      app: 'kalorien',
      version: 3,
      exportedAt: previous.data.exportedAt,
      data: { ...previous.data.data, foods: [] },
    };
  }

  const parsed = offlineExportSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Die Importdatei ist ungültig.');
  }
  return parsed.data;
}
