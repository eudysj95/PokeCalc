// PokeCalc — Pokemon data layer
// Lookup by ID, search by name, stat calculation

import { PokemonData, StatName, TypeName } from '../engine/types';
import monsters from './raw/monsters.json';

// In-memory index for fast search
const pokemonById = new Map<number, PokemonData>();
const pokemonByName = new Map<string, PokemonData>();

for (const raw of monsters as PokemonData[]) {
  pokemonById.set(raw.id, raw);
  pokemonByName.set(raw.name.toLowerCase(), raw);
  if (raw.nameEs) pokemonByName.set(raw.nameEs.toLowerCase(), raw);
}

/**
 * Look up Pokemon by species ID.
 */
export function lookupPokemon(id: number): PokemonData | undefined {
  return pokemonById.get(id);
}

/**
 * Look up Pokemon by exact name (case-insensitive).
 */
export function lookupPokemonByName(name: string): PokemonData | undefined {
  return pokemonByName.get(name.toLowerCase());
}

/**
 * Search Pokemon by partial name match (English or Spanish).
 * Returns results sorted alphabetically, limited to 20.
 * Target: <200ms on reasonable dataset sizes.
 */
export function searchPokemon(query: string): PokemonData[] {
  if (!query || query.length === 0) return [];

  const q = query.toLowerCase();
  const results: PokemonData[] = [];

  for (const pokemon of pokemonById.values()) {
    if (
      pokemon.name.toLowerCase().includes(q) ||
      (pokemon.nameEs && pokemon.nameEs.toLowerCase().includes(q))
    ) {
      results.push(pokemon);
    }
  }

  results.sort((a, b) => a.name.localeCompare(b.name));
  return results.slice(0, 20);
}

/**
 * Get all Pokemon (for full list / dropdown).
 */
export function getAllPokemon(): PokemonData[] {
  return Array.from(pokemonById.values()).sort((a, b) => a.id - b.id);
}

/**
 * Get total number of Pokemon in dataset.
 */
export function getPokemonCount(): number {
  return pokemonById.size;
}
