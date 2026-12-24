// PokeCalc — key/value app settings
// A single SQLite table instead of a separate storage backend (async-storage
// left with AdMob). Values are plain strings; callers parse their own numbers.

import type { SQLiteDatabase } from 'expo-sqlite';
import { getDatabase } from './database';

/** Team the calculator remembers as its active team (icon row + switcher). */
export const SETTING_LAST_TEAM_ID = 'lastTeamId';

/** Last expanded overlay window size, encoded as "340x480". */
export const SETTING_OVERLAY_WINDOW_SIZE = 'overlayWindowSize';

/** Read a setting, or null when it was never written. */
export function getSetting(key: string, db: SQLiteDatabase = getDatabase()): string | null {
  const row = db.getFirstSync<{ value: string }>(
    `SELECT value FROM settings WHERE key = ?`,
    key,
  );
  return row?.value ?? null;
}

/** Create or overwrite a setting. */
export function setSetting(key: string, value: string, db: SQLiteDatabase = getDatabase()): void {
  db.runSync(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    key,
    value,
  );
}
