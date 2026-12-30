import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDatabase } from '@/lib/db';
import {
  createEntry,
  createSession,
  createUser,
  deleteEntry,
  deleteSession,
  findStoredUserByEmail,
  getEntry,
  getGoal,
  getUserBySession,
  listEntries,
  setGoal,
  updateEntry,
} from '@/lib/repository';
import type { EntryInput } from '@/lib/types';

const entryInput: EntryInput = {
  name: 'Haferflocken',
  calories: 350,
  protein: 12,
  carbs: 55,
  fat: 7,
  meal: 'breakfast',
  consumedOn: '2026-01-15',
  consumedAt: '08:30',
};

describe('Repository', () => {
  let database: DatabaseSync;

  beforeEach(() => {
    database = createDatabase(':memory:');
  });

  afterEach(() => {
    database.close();
  });

  function addUser(email = 'max@beispiel.de') {
    return createUser(database, { email, displayName: 'Max', passwordHash: 'test-hash' });
  }

  it('legt Benutzer mit standardmäßigem Tagesziel an', () => {
    const user = addUser();
    expect(user.id).toBeGreaterThan(0);
    expect(findStoredUserByEmail(database, 'MAX@beispiel.de')?.id).toBe(user.id);
    expect(getGoal(database, user.id)?.dailyCalories).toBe(2000);
    expect(() => addUser('MAX@beispiel.de')).toThrow();
  });

  it('lädt nur gültige Sessions und entfernt sie beim Logout', () => {
    const user = addUser();
    createSession(database, user.id, 'gueltig', Date.now() + 60_000);
    createSession(database, user.id, 'abgelaufen', Date.now() - 60_000);
    expect(getUserBySession(database, 'gueltig')?.id).toBe(user.id);
    expect(getUserBySession(database, 'abgelaufen')).toBeNull();
    deleteSession(database, 'gueltig');
    expect(getUserBySession(database, 'gueltig')).toBeNull();
  });

  it('isoliert Einträge nach Benutzer und erlaubt nur eigenen Zugriff', () => {
    const firstUser = addUser();
    const secondUser = addUser('era@beispiel.de');
    const entry = createEntry(database, firstUser.id, entryInput);

    expect(listEntries(database, firstUser.id)).toHaveLength(1);
    expect(listEntries(database, secondUser.id)).toHaveLength(0);
    expect(getEntry(database, entry.id, secondUser.id)).toBeNull();
    expect(updateEntry(database, entry.id, secondUser.id, { ...entryInput, calories: 100 })).toBeNull();
    expect(deleteEntry(database, entry.id, secondUser.id)).toBe(false);

    const updated = updateEntry(database, entry.id, firstUser.id, { ...entryInput, calories: 400 });
    expect(updated?.calories).toBe(400);
    expect(deleteEntry(database, entry.id, firstUser.id)).toBe(true);
    expect(listEntries(database, firstUser.id)).toHaveLength(0);
  });

  it('speichert und aktualisiert das Tagesziel', () => {
    const user = addUser();
    expect(setGoal(database, user.id, 1800).dailyCalories).toBe(1800);
    expect(getGoal(database, user.id)?.dailyCalories).toBe(1800);
    expect(setGoal(database, user.id, 2200).dailyCalories).toBe(2200);
    expect(getGoal(database, user.id)?.dailyCalories).toBe(2200);
  });
});
