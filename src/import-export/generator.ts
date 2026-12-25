// PokeCalc — Smogon paste text generator
// Converts calculator state into standard Smogon/Showdown paste format
//
// Output format:
//   Pokemon @ Item
//   Ability: Name
//   Level: XX
//   EVs: 252 Atk / 4 SpD / 252 Spe
//   Adamant Nature
//   IVs: 31 Hp / 0 Atk
//   - Move1
//   - Move2
//   - Move3
//   - Move4

import { PokemonInput, MoveInput, StatName, NatureName } from '../engine/types';
import { lookupPokemon } from '../data/pokemon';
import { lookupMove } from '../data/moves';

// ── Stat abbreviation mapping ─────────────────────────────────────────────

const STAT_ABBREV: Record<StatName, string> = {
  hp: 'Hp',
  attack: 'Atk',
  defense: 'Def',
  spattack: 'SpA',
  spdefense: 'SpD',
  speed: 'Spe',
};

const STAT_ORDER: StatName[] = ['hp', 'attack', 'defense', 'spattack', 'spdefense', 'speed'];

// ── Nature capitalization ─────────────────────────────────────────────────

function capitalizeNature(nature: NatureName): string {
  return nature.charAt(0).toUpperCase() + nature.slice(1);
}

// ── EV formatting ─────────────────────────────────────────────────────────

function formatEVs(evs: Partial<Record<StatName, number>>): string {
  const parts: string[] = [];

  for (const stat of STAT_ORDER) {
    const value = evs[stat];
    if (value && value > 0) {
      parts.push(`${value} ${STAT_ABBREV[stat]}`);
    }
  }

  return parts.join(' / ') || '0 Atk';
}

// ── IV formatting ─────────────────────────────────────────────────────────

function formatIVs(ivs: Partial<Record<StatName, number>>): string {
  const parts: string[] = [];
  let hasNonDefault = false;

  for (const stat of STAT_ORDER) {
    const value = ivs[stat];
    if (value !== undefined && value !== 31) {
      hasNonDefault = true;
    }
  }

  if (!hasNonDefault) {
    return ''; // all IVs are 31 (default), omit line
  }

  for (const stat of STAT_ORDER) {
    const value = ivs[stat] ?? 31;
    parts.push(`${value} ${STAT_ABBREV[stat]}`);
  }

  return parts.join(' / ');
}

// ── Generator input type ─────────────────────────────────────────────────

export interface GeneratorInput {
  pokemon: PokemonInput;
  moves: MoveInput[];
}

// ── Main generator ───────────────────────────────────────────────────────

/**
 * Generate a Smogon/Showdown paste from calculator state.
 *
 * @param input - Pokemon input + list of moves
 * @returns Formatted Smogon paste text
 */
export function generateSmogonPaste(input: GeneratorInput): string {
  const { pokemon, moves } = input;

  // Look up species name
  const pokemonData = lookupPokemon(pokemon.speciesId);
  const speciesName = pokemonData?.name ?? `Unknown #${pokemon.speciesId}`;

  // Build header line
  let header = speciesName;
  if (pokemon.item) {
    header += ` @ ${pokemon.item}`;
  }

  const lines: string[] = [header];

  // Ability
  if (pokemon.ability) {
    lines.push(`Ability: ${pokemon.ability}`);
  }

  // Level (only if not 100)
  if (pokemon.level !== 100) {
    lines.push(`Level: ${pokemon.level}`);
  }

  // EVs (only if any are set)
  const hasEVs = Object.values(pokemon.evs).some((v) => v && v > 0);
  if (hasEVs) {
    lines.push(`EVs: ${formatEVs(pokemon.evs)}`);
  }

  // Nature
  lines.push(`${capitalizeNature(pokemon.nature)} Nature`);

  // IVs (only if any are non-default)
  const ivsStr = formatIVs(pokemon.ivs);
  if (ivsStr) {
    lines.push(`IVs: ${ivsStr}`);
  }

  // Moves
  for (const move of moves) {
    const moveData = lookupMove(move.moveId, move.isStar);
    let moveName = moveData?.name ?? `Unknown #${move.moveId}`;
    // Hidden Power (PokeMMO): chosen type, written as Showdown "[Type]".
    if (
      moveData?.name === 'Hidden Power' &&
      move.hiddenPowerType &&
      move.hiddenPowerType !== 'NORMAL'
    ) {
      const typeLabel = move.hiddenPowerType.charAt(0) + move.hiddenPowerType.slice(1).toLowerCase();
      moveName += ` [${typeLabel}]`;
    }
    if (move.isStar) {
      moveName += ' ★';
    }
    lines.push(`- ${moveName}`);
  }

  return lines.join('\n');
}

/**
 * Generate Smogon paste for a full calculator state (attacker + defender + move).
 * Returns two paste blocks separated by a blank line.
 */
export function generateFullPaste(
  attacker: PokemonInput,
  defender: PokemonInput,
  moves: MoveInput[],
): string {
  const attackerPaste = generateSmogonPaste({ pokemon: attacker, moves });
  const defenderPaste = generateSmogonPaste({ pokemon: defender, moves: [] });

  return attackerPaste + '\n\n' + defenderPaste;
}
