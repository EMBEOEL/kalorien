import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_hash TEXT NOT NULL,
    display_name TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS goals (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    daily_calories INTEGER NOT NULL CHECK (daily_calories BETWEEN 500 AND 20000),
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    calories INTEGER NOT NULL CHECK (calories >= 0),
    protein REAL NOT NULL DEFAULT 0 CHECK (protein >= 0),
    carbs REAL NOT NULL DEFAULT 0 CHECK (carbs >= 0),
    fat REAL NOT NULL DEFAULT 0 CHECK (fat >= 0),
    meal TEXT NOT NULL CHECK (meal IN ('breakfast', 'lunch', 'dinner', 'snack')),
    consumed_on TEXT NOT NULL,
    consumed_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS entries_user_date_idx ON entries(user_id, consumed_on, consumed_at);
  CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);
`;

export function createDatabase(filename: string): DatabaseSync {
  if (filename !== ':memory:') {
    mkdirSync(path.dirname(filename), { recursive: true });
  }
  const database = new DatabaseSync(filename);
  database.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  database.exec(SCHEMA);
  return database;
}

const globalForDatabase = globalThis as unknown as { kalorienDatabase?: DatabaseSync };

export function getDatabase(): DatabaseSync {
  if (!globalForDatabase.kalorienDatabase) {
    const filename = process.env.DATABASE_PATH ?? path.join(process.cwd(), 'data', 'kalorien.db');
    globalForDatabase.kalorienDatabase = createDatabase(filename);
  }
  return globalForDatabase.kalorienDatabase;
}
