// PokeCalc — Move data layer
// Lookup by ID (including star moves), search by name (English or Spanish)

import { MoveData, TypeName } from '../engine/types';
import movesRaw from './raw/moves.json';
import { MOVES_ES } from '../i18n/es';

// In-memory index
const movesById = new Map<number, MoveData>();
const movesByName = new Map<string, MoveData>();
const starMovesByBaseId = new Map<number, MoveData[]>();

// Spanish name → English name, for search in either language
const spanishToEnglish = new Map<string, string>();
for (const [en, es] of Object.entries(MOVES_ES)) {
  spanishToEnglish.set(es.toLowerCase(), en.toLowerCase());
}

for (const raw of movesRaw as MoveData[]) {
  if (raw.isStar) {
    // Star moves go only in the star index, not in the main maps
    const baseId = raw.id;
    if (!starMovesByBaseId.has(baseId)) {
      starMovesByBaseId.set(baseId, []);
    }
    starMovesByBaseId.get(baseId)!.push(raw);
  } else {
    // Base moves go in the main maps
    movesById.set(raw.id, raw);
    movesByName.set(raw.name.toLowerCase(), raw);
  }
}

/**
 * Look up a move by ID.
 * If isStar is true, prefer the star variant if available.
 */
export function lookupMove(id: number, isStar?: boolean): MoveData | undefined {
  if (isStar) {
    const starVariants = starMovesByBaseId.get(id);
    if (starVariants && starVariants.length > 0) {
      return starVariants[0];
    }
    // Fallback to base move if no star variant
    return movesById.get(id);
  }
  return movesById.get(id);
}

/**
 * Look up a move by exact name (case-insensitive).
 */
export function lookupMoveByName(name: string): MoveData | undefined {
  return movesByName.get(name.toLowerCase());
}

/**
 * Get all star moves available for a given base move ID.
 */
export function getStarMoves(baseMoveId: number): MoveData[] {
  return starMovesByBaseId.get(baseMoveId) ?? [];
}

/**
 * Check if a move has a star variant.
 */
export function hasStarVariant(moveId: number): boolean {
  return starMovesByBaseId.has(moveId) && starMovesByBaseId.get(moveId)!.length > 0;
}

/**
 * Search moves by partial name match, in English or Spanish.
 * When `restrictTo` is given, only moves whose ID is in the set are
 * considered (used to filter by a Pokemon's learnset).
 * Returns results sorted alphabetically, limited to 20.
 */
export function searchMoves(query: string, restrictTo?: ReadonlySet<number>): MoveData[] {
  if (!query || query.length === 0) return [];

  const q = query.toLowerCase();
  // If the query matches a Spanish name, also search its English equivalent
  const englishQuery = spanishToEnglish.get(q) ?? q;
  const results: MoveData[] = [];

  for (const move of movesByName.values()) {
    if (restrictTo && !restrictTo.has(move.id)) continue;
    const esName = MOVES_ES[move.name]?.toLowerCase() ?? '';
    if (move.name.toLowerCase().includes(q) || move.name.toLowerCase().includes(englishQuery) || (esName && esName.includes(q))) {
      results.push(move);
    }
  }

  results.sort((a, b) => a.name.localeCompare(b.name));
  return results.slice(0, 20);
}

/**
 * Get all moves (for full list / dropdown).
 */
export function getAllMoves(): MoveData[] {
  return Array.from(movesById.values()).sort((a, b) => a.id - b.id);
}

/**
 * Get moves of a specific type.
 */
export function getMovesByType(type: TypeName): MoveData[] {
  return Array.from(movesById.values())
    .filter((m) => m.type === type)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Get total number of moves in dataset.
 */
export function getMoveCount(): number {
  return movesById.size;
}
