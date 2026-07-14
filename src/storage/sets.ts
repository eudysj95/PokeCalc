// PokeCalc — Saved Sets CRUD
// Insert, list, get, delete Pokemon sets in SQLite

import type { PokemonInput, MoveInput, FieldState } from '../engine/types';
import { getDatabase } from './database';

// ── Types ───────────────────────────────────────────────────────────────────

export interface SavedSet {
  id: number;
  name: string;
  description: string | null;
  attacker: PokemonInput;
  defender: PokemonInput;
  move: MoveInput;
  field: FieldState;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSetInput {
  name: string;
  description?: string;
  attacker: PokemonInput;
  defender: PokemonInput;
  move: MoveInput;
  field: FieldState;
}

// ── CRUD ────────────────────────────────────────────────────────────────────

/**
 * Insert a new saved set. Returns the inserted row ID.
 */
export function insertSet(input: CreateSetInput): number {
  const db = getDatabase();
  const result = db.runSync(
    `INSERT INTO saved_sets (name, description, attacker_json, defender_json, move_json, field_json)
     VALUES (?, ?, ?, ?, ?, ?)`,
    input.name,
    input.description ?? null,
    JSON.stringify(input.attacker),
    JSON.stringify(input.defender),
    JSON.stringify(input.move),
    JSON.stringify(input.field),
  );
  return result.lastInsertRowId;
}

/**
 * List all saved sets, newest first.
 */
export function listSets(): SavedSet[] {
  const db = getDatabase();
  const rows = db.getAllSync<{
    id: number;
    name: string;
    description: string | null;
    attacker_json: string;
    defender_json: string;
    move_json: string;
    field_json: string;
    created_at: string;
    updated_at: string;
  }>(
    `SELECT id, name, description, attacker_json, defender_json, move_json, field_json, created_at, updated_at
     FROM saved_sets
     ORDER BY created_at DESC`,
  );
  return rows.map(parseRow);
}

/**
 * Get a single saved set by ID.
 */
export function getSet(id: number): SavedSet | null {
  const db = getDatabase();
  const row = db.getFirstSync<{
    id: number;
    name: string;
    description: string | null;
    attacker_json: string;
    defender_json: string;
    move_json: string;
    field_json: string;
    created_at: string;
    updated_at: string;
  }>(
    `SELECT id, name, description, attacker_json, defender_json, move_json, field_json, created_at, updated_at
     FROM saved_sets
     WHERE id = ?`,
    id,
  );
  return row ? parseRow(row) : null;
}

/**
 * Delete a saved set by ID. Returns true if a row was deleted.
 */
export function deleteSet(id: number): boolean {
  const db = getDatabase();
  const result = db.runSync('DELETE FROM saved_sets WHERE id = ?', id);
  return result.changes > 0;
}

/**
 * Update a saved set's name and description.
 */
export function updateSet(
  id: number,
  patch: { name?: string; description?: string; attacker?: PokemonInput; defender?: PokemonInput; move?: MoveInput; field?: FieldState },
): boolean {
  const db = getDatabase();
  const sets: string[] = [];
  const values: (string | number | null)[] = [];

  if (patch.name !== undefined) {
    sets.push('name = ?');
    values.push(patch.name);
  }
  if (patch.description !== undefined) {
    sets.push('description = ?');
    values.push(patch.description);
  }
  if (patch.attacker !== undefined) {
    sets.push('attacker_json = ?');
    values.push(JSON.stringify(patch.attacker));
  }
  if (patch.defender !== undefined) {
    sets.push('defender_json = ?');
    values.push(JSON.stringify(patch.defender));
  }
  if (patch.move !== undefined) {
    sets.push('move_json = ?');
    values.push(JSON.stringify(patch.move));
  }
  if (patch.field !== undefined) {
    sets.push('field_json = ?');
    values.push(JSON.stringify(patch.field));
  }

  if (sets.length === 0) return false;

  sets.push("updated_at = datetime('now')");
  values.push(id);

  const result = db.runSync(
    `UPDATE saved_sets SET ${sets.join(', ')} WHERE id = ?`,
    ...values,
  );
  return result.changes > 0;
}

// ── Internal ────────────────────────────────────────────────────────────────

function parseRow(row: {
  id: number;
  name: string;
  description: string | null;
  attacker_json: string;
  defender_json: string;
  move_json: string;
  field_json: string;
  created_at: string;
  updated_at: string;
}): SavedSet {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    attacker: JSON.parse(row.attacker_json) as PokemonInput,
    defender: JSON.parse(row.defender_json) as PokemonInput,
    move: JSON.parse(row.move_json) as MoveInput,
    field: JSON.parse(row.field_json) as FieldState,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
