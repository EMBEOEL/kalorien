import type { DatabaseSync } from 'node:sqlite';
import type { Entry, EntryInput, Goal, Meal, User } from '@/lib/types';

type UserRow = {
  id: number;
  email: string;
  password_hash: string;
  display_name: string;
  created_at: string;
};

type EntryRow = {
  id: number;
  user_id: number;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  meal: Meal;
  consumed_on: string;
  consumed_at: string;
  created_at: string;
  updated_at: string;
};

type GoalRow = {
  daily_calories: number;
  updated_at: string;
};

export type StoredUser = User & { passwordHash: string };

function mapUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    createdAt: row.created_at,
  };
}

function mapStoredUser(row: UserRow): StoredUser {
  return { ...mapUser(row), passwordHash: row.password_hash };
}

function mapEntry(row: EntryRow): Entry {
  return {
    id: row.id,
    name: row.name,
    calories: row.calories,
    protein: row.protein,
    carbs: row.carbs,
    fat: row.fat,
    meal: row.meal,
    consumedOn: row.consumed_on,
    consumedAt: row.consumed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapGoal(row: GoalRow): Goal {
  return { dailyCalories: row.daily_calories, updatedAt: row.updated_at };
}

export function createUser(
  database: DatabaseSync,
  input: { email: string; displayName: string; passwordHash: string },
): User {
  const now = new Date().toISOString();
  database.exec('BEGIN IMMEDIATE');
  try {
    const result = database
      .prepare('INSERT INTO users (email, password_hash, display_name, created_at) VALUES (?, ?, ?, ?)')
      .run(input.email, input.passwordHash, input.displayName, now);
    const userId = Number(result.lastInsertRowid);
    database.prepare('INSERT INTO goals (user_id, daily_calories, updated_at) VALUES (?, ?, ?)').run(userId, 2000, now);
    database.exec('COMMIT');
    return { id: userId, email: input.email, displayName: input.displayName, createdAt: now };
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

export function findStoredUserByEmail(database: DatabaseSync, email: string): StoredUser | null {
  const row = database.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE').get(email) as UserRow | undefined;
  return row ? mapStoredUser(row) : null;
}

export function getUserById(database: DatabaseSync, userId: number): User | null {
  const row = database.prepare('SELECT * FROM users WHERE id = ?').get(userId) as UserRow | undefined;
  return row ? mapUser(row) : null;
}

export function createSession(
  database: DatabaseSync,
  userId: number,
  tokenHash: string,
  expiresAt: number,
): void {
  database.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
  database
    .prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .run(tokenHash, userId, expiresAt, new Date().toISOString());
}

export function getUserBySession(database: DatabaseSync, tokenHash: string): User | null {
  const row = database
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(tokenHash, Date.now()) as UserRow | undefined;
  return row ? mapUser(row) : null;
}

export function deleteSession(database: DatabaseSync, tokenHash: string): void {
  database.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

export function listEntries(database: DatabaseSync, userId: number): Entry[] {
  const rows = database
    .prepare('SELECT * FROM entries WHERE user_id = ? ORDER BY consumed_on DESC, consumed_at DESC, id DESC')
    .all(userId) as unknown as EntryRow[];
  return rows.map(mapEntry);
}

export function getEntry(database: DatabaseSync, entryId: number, userId: number): Entry | null {
  const row = database
    .prepare('SELECT * FROM entries WHERE id = ? AND user_id = ?')
    .get(entryId, userId) as EntryRow | undefined;
  return row ? mapEntry(row) : null;
}

export function createEntry(database: DatabaseSync, userId: number, input: EntryInput): Entry {
  const now = new Date().toISOString();
  const result = database
    .prepare(
      `INSERT INTO entries
       (user_id, name, calories, protein, carbs, fat, meal, consumed_on, consumed_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      userId,
      input.name,
      input.calories,
      input.protein,
      input.carbs,
      input.fat,
      input.meal,
      input.consumedOn,
      input.consumedAt,
      now,
      now,
    );
  const entry = getEntry(database, Number(result.lastInsertRowid), userId);
  if (!entry) throw new Error('Der Eintrag konnte nicht geladen werden.');
  return entry;
}

export function updateEntry(database: DatabaseSync, entryId: number, userId: number, input: EntryInput): Entry | null {
  const result = database
    .prepare(
      `UPDATE entries SET
       name = ?, calories = ?, protein = ?, carbs = ?, fat = ?, meal = ?,
       consumed_on = ?, consumed_at = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
    )
    .run(
      input.name,
      input.calories,
      input.protein,
      input.carbs,
      input.fat,
      input.meal,
      input.consumedOn,
      input.consumedAt,
      new Date().toISOString(),
      entryId,
      userId,
    );
  return result.changes > 0 ? getEntry(database, entryId, userId) : null;
}

export function deleteEntry(database: DatabaseSync, entryId: number, userId: number): boolean {
  const result = database.prepare('DELETE FROM entries WHERE id = ? AND user_id = ?').run(entryId, userId);
  return result.changes > 0;
}

export function getGoal(database: DatabaseSync, userId: number): Goal | null {
  const row = database
    .prepare('SELECT daily_calories, updated_at FROM goals WHERE user_id = ?')
    .get(userId) as GoalRow | undefined;
  return row ? mapGoal(row) : null;
}

export function setGoal(database: DatabaseSync, userId: number, dailyCalories: number): Goal {
  const now = new Date().toISOString();
  database
    .prepare(
      `INSERT INTO goals (user_id, daily_calories, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET daily_calories = excluded.daily_calories, updated_at = excluded.updated_at`,
    )
    .run(userId, dailyCalories, now);
  return { dailyCalories, updatedAt: now };
}
