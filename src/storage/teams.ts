// PokeCalc — Teams CRUD
// A team holds up to 6 members; each member is a Pokemon set (species, level,
// nature, EVs/IVs, item, ability) plus its 4 registered moves.

import type { SQLiteDatabase } from 'expo-sqlite';
import type { PokemonInput, MoveInput } from '../engine/types';
import { getDatabase } from './database';

// ── Types ───────────────────────────────────────────────────────────────────

export const TEAM_SIZE = 6;
export const MAX_TEAM_MOVES = 4;

/** One Pokemon slot of a team: the set data plus its registered moves. */
export interface TeamMember {
  pokemon: PokemonInput;
  /** Up to 4 moves the member knows (battle-time flags are not stored). */
  moves: MoveInput[];
}

export interface Team {
  id: number;
  name: string;
  /** Fixed length 6; null = empty slot. Index = slot - 1. */
  members: (TeamMember | null)[];
  createdAt: string;
  updatedAt: string;
}

interface TeamRow {
  id: number;
  name: string;
  created_at: string;
  updated_at: string;
}

interface MemberRow {
  slot: number;
  member_json: string;
}

// ── CRUD ────────────────────────────────────────────────────────────────────

/** List all teams, newest first. */
export function listTeams(db: SQLiteDatabase = getDatabase()): Team[] {
  const rows = db.getAllSync<TeamRow>(
    `SELECT id, name, created_at, updated_at FROM teams ORDER BY created_at DESC`,
  );
  return rows.map((row) => ({ ...parseTeamRow(row), members: loadMembers(db, row.id) }));
}

/** Get one team with its 6 slots (null = empty) or null when missing. */
export function getTeam(id: number, db: SQLiteDatabase = getDatabase()): Team | null {
  const row = db.getFirstSync<TeamRow>(
    `SELECT id, name, created_at, updated_at FROM teams WHERE id = ?`,
    id,
  );
  if (!row) return null;
  return { ...parseTeamRow(row), members: loadMembers(db, row.id) };
}

/** Create a team with 6 empty slots. Returns the new row ID. */
export function createTeam(name: string, db: SQLiteDatabase = getDatabase()): number {
  const result = db.runSync(`INSERT INTO teams (name) VALUES (?)`, name.trim() || 'Mi equipo');
  notifyTeamsChanged();
  return result.lastInsertRowId;
}

/** Rename a team. Returns whether a row was updated. */
export function renameTeam(id: number, name: string, db: SQLiteDatabase = getDatabase()): boolean {
  const result = db.runSync(
    `UPDATE teams SET name = ?, updated_at = datetime('now') WHERE id = ?`,
    name.trim() || 'Mi equipo',
    id,
  );
  if (result.changes > 0) notifyTeamsChanged();
  return result.changes > 0;
}

/**
 * Delete a team and all its members (explicit cascade — the schema does not
 * rely on PRAGMA foreign_keys, which expo-sqlite does not enable by default).
 */
export function deleteTeam(id: number, db: SQLiteDatabase = getDatabase()): boolean {
  db.runSync(`DELETE FROM team_members WHERE team_id = ?`, id);
  const result = db.runSync(`DELETE FROM teams WHERE id = ?`, id);
  if (result.changes > 0) notifyTeamsChanged();
  return result.changes > 0;
}

/** Insert or replace the member in a slot (1..6). */
export function saveTeamMember(
  teamId: number,
  slot: number,
  member: TeamMember,
  db: SQLiteDatabase = getDatabase(),
): void {
  if (slot < 1 || slot > TEAM_SIZE) {
    throw new RangeError(`slot must be between 1 and ${TEAM_SIZE}`);
  }
  db.runSync(
    `INSERT INTO team_members (team_id, slot, member_json) VALUES (?, ?, ?)
     ON CONFLICT (team_id, slot) DO UPDATE SET
       member_json = excluded.member_json,
       updated_at = datetime('now')`,
    teamId,
    slot,
    JSON.stringify(member),
  );
  db.runSync(`UPDATE teams SET updated_at = datetime('now') WHERE id = ?`, teamId);
  notifyTeamsChanged();
}

/** Remove the member from a slot. Returns whether a row was deleted. */
export function clearTeamMember(
  teamId: number,
  slot: number,
  db: SQLiteDatabase = getDatabase(),
): boolean {
  const result = db.runSync(
    `DELETE FROM team_members WHERE team_id = ? AND slot = ?`,
    teamId,
    slot,
  );
  if (result.changes > 0) {
    db.runSync(`UPDATE teams SET updated_at = datetime('now') WHERE id = ?`, teamId);
    notifyTeamsChanged();
  }
  return result.changes > 0;
}

// ── Change notification ─────────────────────────────────────────────────────
// Teams are read synchronously, so consumers (the calculator's icon row) have
// no way to notice edits made from the Equipos tab. This tiny bus closes that
// gap without a reactive storage layer.

type TeamsListener = () => void;
const listeners = new Set<TeamsListener>();

/** Subscribe to any team/member write. Returns the unsubscribe function. */
export function subscribeTeamsChanges(listener: TeamsListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyTeamsChanged(): void {
  for (const listener of [...listeners]) listener();
}

// ── Internal ────────────────────────────────────────────────────────────────

function parseTeamRow(row: TeamRow): Omit<Team, 'members'> {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function loadMembers(db: SQLiteDatabase, teamId: number): (TeamMember | null)[] {
  const rows = db.getAllSync<MemberRow>(
    `SELECT slot, member_json FROM team_members WHERE team_id = ?`,
    teamId,
  );
  const members: (TeamMember | null)[] = new Array(TEAM_SIZE).fill(null);
  for (const row of rows) {
    if (row.slot < 1 || row.slot > TEAM_SIZE) continue;
    try {
      members[row.slot - 1] = JSON.parse(row.member_json) as TeamMember;
    } catch {
      // Corrupt row: keep the slot empty rather than crashing the list.
      members[row.slot - 1] = null;
    }
  }
  return members;
}
