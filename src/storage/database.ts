// PokeCalc — SQLite database initialization and schema migration
// Uses expo-sqlite modern sync API with SQLiteProvider pattern

import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

const DATABASE_NAME = 'pokecalc.db';
const DATABASE_VERSION = 3;

// ── Schema ──────────────────────────────────────────────────────────────────

const SCHEMA_V1 = `
  PRAGMA journal_mode = 'wal';

  CREATE TABLE IF NOT EXISTS saved_sets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    attacker_json TEXT NOT NULL,
    defender_json TEXT NOT NULL,
    move_json TEXT NOT NULL,
    field_json TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS calc_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    attacker_json TEXT NOT NULL,
    defender_json TEXT NOT NULL,
    move_json TEXT NOT NULL,
    field_json TEXT NOT NULL,
    result_json TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`;

const SCHEMA_V2 = `
  CREATE TABLE IF NOT EXISTS teams (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS team_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    team_id INTEGER NOT NULL,
    slot INTEGER NOT NULL CHECK (slot BETWEEN 1 AND 6),
    member_json TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (team_id, slot)
  );
`;

const SCHEMA_V3 = `
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`;

// ── Database singleton ──────────────────────────────────────────────────────

let _db: SQLiteDatabase | null = null;

/**
 * Open the database synchronously and run migrations.
 * Call once at app startup or use as SQLiteProvider onInit callback.
 */
export function initDatabase(db: SQLiteDatabase): void {
  migrateDb(db);
}

/**
 * Get or open the database synchronously.
 * Prefer SQLiteProvider + useSQLiteContext for React components.
 * This singleton is for non-React contexts (storage modules, tests).
 */
export function getDatabase(): SQLiteDatabase {
  if (!_db) {
    _db = openDatabaseSync(DATABASE_NAME);
    migrateDb(_db);
  }
  return _db;
}

// ── Migration ───────────────────────────────────────────────────────────────

function migrateDb(db: SQLiteDatabase): void {
  const result = db.getFirstSync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = result?.user_version ?? 0;

  if (currentVersion >= DATABASE_VERSION) {
    return;
  }

  if (currentVersion === 0) {
    db.execSync(SCHEMA_V1);
  }

  if (currentVersion <= 1) {
    db.execSync(SCHEMA_V2);
  }

  if (currentVersion <= 2) {
    db.execSync(SCHEMA_V3);
  }

  // Future migrations:
  // if (currentVersion === 1) {
  //   db.execSync(`ALTER TABLE ...`);
  // }

  db.execSync(`PRAGMA user_version = ${DATABASE_VERSION}`);
}

/**
 * Close the database singleton. Useful for tests or cleanup.
 */
export function closeDatabase(): void {
  if (_db) {
    _db.closeSync();
    _db = null;
  }
}

export { DATABASE_NAME, DATABASE_VERSION };
