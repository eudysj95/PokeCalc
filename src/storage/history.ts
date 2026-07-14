// PokeCalc — Calculation History CRUD
// Insert, list, delete calculation history entries in SQLite

import type { PokemonInput, MoveInput, FieldState, DamageResult } from '../engine/types';
import { getDatabase } from './database';

// ── Types ───────────────────────────────────────────────────────────────────

export interface HistoryEntry {
  id: number;
  attacker: PokemonInput;
  defender: PokemonInput;
  move: MoveInput;
  field: FieldState;
  result: DamageResult;
  createdAt: string;
}

export interface CreateHistoryInput {
  attacker: PokemonInput;
  defender: PokemonInput;
  move: MoveInput;
  field: FieldState;
  result: DamageResult;
}

// ── CRUD ────────────────────────────────────────────────────────────────────

/**
 * Insert a new calculation history entry. Returns the inserted row ID.
 */
export function insertHistory(input: CreateHistoryInput): number {
  const db = getDatabase();
  const result = db.runSync(
    `INSERT INTO calc_history (attacker_json, defender_json, move_json, field_json, result_json)
     VALUES (?, ?, ?, ?, ?)`,
    JSON.stringify(input.attacker),
    JSON.stringify(input.defender),
    JSON.stringify(input.move),
    JSON.stringify(input.field),
    JSON.stringify(input.result),
  );
  return result.lastInsertRowId;
}

/**
 * List all history entries, newest first.
 * Optionally limit the number of results.
 */
export function listHistory(limit?: number): HistoryEntry[] {
  const db = getDatabase();
  const query = limit
    ? `SELECT id, attacker_json, defender_json, move_json, field_json, result_json, created_at
       FROM calc_history
       ORDER BY created_at DESC
       LIMIT ?`
    : `SELECT id, attacker_json, defender_json, move_json, field_json, result_json, created_at
       FROM calc_history
       ORDER BY created_at DESC`;

  const rows = db.getAllSync<{
    id: number;
    attacker_json: string;
    defender_json: string;
    move_json: string;
    field_json: string;
    result_json: string;
    created_at: string;
  }>(query, ...(limit ? [limit] : []));

  return rows.map(parseRow);
}

/**
 * Delete a history entry by ID. Returns true if a row was deleted.
 */
export function deleteHistory(id: number): boolean {
  const db = getDatabase();
  const result = db.runSync('DELETE FROM calc_history WHERE id = ?', id);
  return result.changes > 0;
}

/**
 * Clear all history entries.
 */
export function clearHistory(): void {
  const db = getDatabase();
  db.runSync('DELETE FROM calc_history');
}

/**
 * Get the total number of history entries.
 */
export function getHistoryCount(): number {
  const db = getDatabase();
  const row = db.getFirstSync<{ count: number }>('SELECT COUNT(*) as count FROM calc_history');
  return row?.count ?? 0;
}

// ── Internal ────────────────────────────────────────────────────────────────

function parseRow(row: {
  id: number;
  attacker_json: string;
  defender_json: string;
  move_json: string;
  field_json: string;
  result_json: string;
  created_at: string;
}): HistoryEntry {
  return {
    id: row.id,
    attacker: JSON.parse(row.attacker_json) as PokemonInput,
    defender: JSON.parse(row.defender_json) as PokemonInput,
    move: JSON.parse(row.move_json) as MoveInput,
    field: JSON.parse(row.field_json) as FieldState,
    result: JSON.parse(row.result_json) as DamageResult,
    createdAt: row.created_at,
  };
}
