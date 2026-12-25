// PokeCalc — Smogon paste text parser
// Converts standard Smogon/Showdown paste format into calculator state
//
// Supported format:
//   Pokemon @ Item
//   Ability: Name
//   Level: 50
//   EVs: 252 Atk / 4 SpD / 252 Spe
//   IVs: 31 Hp / 0 Atk
//   Adamant Nature
//   - Move1
//   - Move2
//   - Move3
//   - Move4

import { PokemonInput, MoveInput, StatName, NatureName, TypeName, TYPE_NAMES, DEFAULT_FIELD } from '../engine/types';
import { lookupPokemonByName, searchPokemon } from '../data/pokemon';
import { lookupMoveByName, lookupMove, searchMoves } from '../data/moves';
import type { MoveData } from '../engine/types';

// ── Types ──────────────────────────────────────────────────────────────────

export interface ParsedSet {
  pokemon: PokemonInput;
  moves: MoveInput[];
  rawSpeciesName: string;
  rawMoveNames: string[];
  errors: string[];
}

// ── Stat abbreviation mapping ─────────────────────────────────────────────

const EV_STAT_MAP: Record<string, StatName> = {
  hp: 'hp',
  atk: 'attack',
  def: 'defense',
  spa: 'spattack',
  spd: 'spdefense',
  spe: 'speed',
};

// ── Nature name normalization ─────────────────────────────────────────────

const NATURE_NAMES = new Set([
  'hardy', 'lonely', 'adamant', 'naughty',
  'bold', 'docile', 'impish', 'lax',
  'timid', 'hasty', 'serious', 'jolly', 'naive',
  'modest', 'mild', 'quiet', 'bashful', 'rash',
  'relaxed', 'sassy', 'careful', 'quirky',
  'brave', 'calm', 'gentle',
]);

function normalizeNature(raw: string): NatureName {
  const lower = raw.toLowerCase().trim();
  if (NATURE_NAMES.has(lower)) {
    return lower as NatureName;
  }
  return 'hardy'; // fallback to neutral
}

// ── Species header normalization ──────────────────────────────────────────

/**
 * Extract the species name from a PokePaste/Showdown header:
 *   "Garchomp" / "Garchomp (M)" / "Nickname (Garchomp)" /
 *   "Nickname (Garchomp) (F)".
 */
function extractSpeciesName(header: string): string {
  let name = header.trim();
  // Strip a trailing gender marker used by Showdown/PokePaste.
  name = name.replace(/\s*\((?:M|F)\)\s*$/i, '').trim();
  // "Nickname (Species)" carries the species inside the parentheses.
  const nicknameMatch = name.match(/^.+?\s*\(([^()]+)\)$/);
  if (nicknameMatch) {
    name = nicknameMatch[1].trim();
  }
  return name;
}

// ── EV parsing ────────────────────────────────────────────────────────────

function parseEVs(evsStr: string): Partial<Record<StatName, number>> {
  const evs: Partial<Record<StatName, number>> = {};
  const parts = evsStr.split('/').map((s) => s.trim());

  for (const part of parts) {
    // Format: "252 Atk" or "4 SpD"
    const match = part.match(/^(\d+)\s+(\w+)$/);
    if (!match) continue;

    const value = parseInt(match[1], 10);
    const abbr = match[2].toLowerCase();
    const stat = EV_STAT_MAP[abbr];

    if (stat) {
      evs[stat] = value;
    }
  }

  return evs;
}

// ── IV parsing ────────────────────────────────────────────────────────────

function parseIVs(ivsStr: string): Partial<Record<StatName, number>> {
  const ivs: Partial<Record<StatName, number>> = {};
  const parts = ivsStr.split('/').map((s) => s.trim());

  for (const part of parts) {
    const match = part.match(/^(\d+)\s+(\w+)$/);
    if (!match) continue;

    const value = parseInt(match[1], 10);
    const abbr = match[2].toLowerCase();
    const stat = EV_STAT_MAP[abbr];

    if (stat) {
      ivs[stat] = value;
    }
  }

  return ivs;
}

// ── Move resolution ───────────────────────────────────────────────────────

// PokeMMO is gen 5: 17 types, Normal is not a selectable Hidden Power type.
const HIDDEN_POWER_TYPES = new Set<string>(TYPE_NAMES.filter((t) => t !== 'NORMAL'));

/**
 * Extract the type from a Showdown Hidden Power variant name:
 * "Hidden Power [Ice]" (gen 6+), "Hidden Power (Ice)" or "Hidden Power Ice".
 * Returns null when the name is not a typed Hidden Power or the type is not
 * a legal PokeMMO Hidden Power type.
 */
function extractHiddenPowerType(name: string): TypeName | null {
  const match = name.match(
    /^hidden power(?:\s*\[\s*([a-z]+)\s*\]|\s*\(\s*([a-z]+)\s*\)|\s+([a-z]+))$/i,
  );
  if (!match) return null;
  const typeRaw = (match[1] ?? match[2] ?? match[3] ?? '').toUpperCase();
  return HIDDEN_POWER_TYPES.has(typeRaw) ? (typeRaw as TypeName) : null;
}

/**
 * Resolve a move name to a MoveInput.
 * Handles star moves marked with ★ or " (star)" suffix and Showdown Hidden
 * Power type variants ("Hidden Power [Ice]").
 */
function resolveMove(name: string): { input: MoveInput; resolved: boolean } {
  const trimmed = name.trim();

  // Check for star move notation: "Thunderbolt ★" or "Thunderbolt (star)"
  const isStar = trimmed.includes('★') || trimmed.toLowerCase().includes('(star)');
  const baseName = trimmed
    .replace(/★/g, '')
    .replace(/\s*\(star\)\s*/i, '')
    .trim();

  // Try exact lookup first
  const move = lookupMoveByName(baseName);
  if (move) {
    return {
      input: { moveId: move.id, isStar: isStar || undefined },
      resolved: true,
    };
  }

  // Showdown Hidden Power variants map to one move plus a chosen type.
  const hiddenPowerType = extractHiddenPowerType(baseName);
  const hiddenPower = hiddenPowerType ? lookupMoveByName('Hidden Power') : undefined;
  if (hiddenPowerType && hiddenPower) {
    return {
      input: {
        moveId: hiddenPower.id,
        isStar: isStar || undefined,
        hiddenPowerType,
      },
      resolved: true,
    };
  }

  // Try search for close match
  const results = searchMoves(baseName);
  if (results.length > 0) {
    const best = results[0];
    return {
      input: { moveId: best.id, isStar: isStar || undefined },
      resolved: true,
    };
  }

  return { input: { moveId: 0, isStar: isStar || undefined }, resolved: false };
}

// ── Main parser ───────────────────────────────────────────────────────────

/**
 * Parse a Smogon/Showdown paste text into calculator-compatible state.
 *
 * Handles single Pokemon blocks. Extra Pokemon after the first are ignored
 * (the caller can call this multiple times for multi-paste text).
 */
export function parseSmogonPaste(text: string): ParsedSet {
  const errors: string[] = [];
  const lines = text.split('\n').map((l) => l.trim());

  let speciesName = '';
  let itemName: string | undefined;
  let abilityName: string | undefined;
  let level = 100;
  let evsStr = '';
  let ivsStr = '';
  let natureStr = '';
  const moveNames: string[] = [];

  // ── Parse lines ─────────────────────────────────────────────

  for (const line of lines) {
    if (!line) continue;

    // Species + Item line: "Garchomp @ Choice Band" or "Garchomp"
    if (!line.startsWith('-') && !line.includes(':')) {
      // Check if this is a bare nature line (e.g., "Adamant" or "Adamant Nature")
      const cleanNature = line.replace(/\s+Nature$/i, '').trim().toLowerCase();
      if (NATURE_NAMES.has(cleanNature) && !natureStr) {
        natureStr = cleanNature;
      } else if (!speciesName) {
        // Try as species + item
        const atMatch = line.match(/^(.+?)\s*@\s*(.+)$/);
        if (atMatch) {
          speciesName = extractSpeciesName(atMatch[1]);
          itemName = atMatch[2].trim();
        } else if (!line.endsWith('Nature')) {
          speciesName = extractSpeciesName(line);
        }
      }
    }

    // Ability line
    const abilityMatch = line.match(/^Ability:\s*(.+)$/i);
    if (abilityMatch) {
      abilityName = abilityMatch[1].trim();
    }

    // Level line
    const levelMatch = line.match(/^Level:\s*(\d+)$/i);
    if (levelMatch) {
      level = parseInt(levelMatch[1], 10);
    }

    // EVs line
    const evsMatch = line.match(/^EVs:\s*(.+)$/i);
    if (evsMatch) {
      evsStr = evsMatch[1].trim();
    }

    // IVs line
    const ivsMatch = line.match(/^IVs:\s*(.+)$/i);
    if (ivsMatch) {
      ivsStr = ivsMatch[1].trim();
    }

    // Nature line: "Adamant Nature" or just "Adamant"
    const natureMatch = line.match(/^(\w+)\s+Nature$/i);
    if (natureMatch) {
      natureStr = natureMatch[1].toLowerCase();
    }

    // Move lines: "- Earthquake" or "- Thunderbolt ★"
    const moveMatch = line.match(/^-\s*(.+)$/);
    if (moveMatch) {
      moveNames.push(moveMatch[1].trim());
    }
  }

  // ── Resolve species ────────────────────────────────────────

  let speciesId = 0;
  if (speciesName) {
    const pokemon = lookupPokemonByName(speciesName);
    if (pokemon) {
      speciesId = pokemon.id;
    } else {
      // Try search for close match
      const results = searchPokemon(speciesName);
      if (results.length > 0) {
        speciesId = results[0].id;
        errors.push(`Species "${speciesName}" not found exactly, using "${results[0].name}"`);
      } else {
        errors.push(`Species "${speciesName}" not found in database`);
      }
    }
  } else {
    errors.push('No species name found in paste');
  }

  // ── Resolve moves ──────────────────────────────────────────

  const resolvedMoves: MoveInput[] = [];
  const rawMoveNames: string[] = [];

  for (const name of moveNames) {
    const { input, resolved } = resolveMove(name);
    resolvedMoves.push(input);
    rawMoveNames.push(name);
    if (!resolved) {
      errors.push(`Move "${name}" not found in database`);
    }
  }

  // ── Build PokemonInput ─────────────────────────────────────

  const pokemon: PokemonInput = {
    speciesId,
    level,
    nature: normalizeNature(natureStr),
    evs: evsStr ? parseEVs(evsStr) : {},
    ivs: ivsStr ? parseIVs(ivsStr) : {},
    item: itemName,
    ability: abilityName,
  };

  return {
    pokemon,
    moves: resolvedMoves,
    rawSpeciesName: speciesName,
    rawMoveNames: moveNames,
    errors,
  };
}

/**
 * Parse multiple Pokemon from a multi-paste text block.
 * Each Pokemon block is separated by a blank line or starts at the beginning.
 */
export function parseMultiPaste(text: string): ParsedSet[] {
  // Split on blank lines or lines that look like new Pokemon starts
  const blocks: string[] = [];
  let current = '';

  const lines = text.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed && current) {
      blocks.push(current);
      current = '';
    } else {
      current += (current ? '\n' : '') + line;
    }
  }
  if (current) {
    blocks.push(current);
  }

  return blocks
    .filter((b) => b.trim().length > 0)
    .map((block) => parseSmogonPaste(block));
}
