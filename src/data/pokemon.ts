// PokeCalc — Pokemon data layer
// Lookup by ID, search by name, stat calculation

import { PokemonData, StatName, TypeName } from '../engine/types';
import monsters from './raw/monsters.json';

// In-memory index for fast search
const pokemonById = new Map<number, PokemonData>();
const pokemonByName = new Map<string, PokemonData>();

/** Battle formes live at synthetic ids >= 7000 — not valid Pokédex numbers. */
const FORME_ID_THRESHOLD = 7000;

// Base species by lowercase name: formes resolve back to their base species
// through this map (their own synthetic id is useless in sprite URLs).
const baseIdByName = new Map<string, number>();

for (const raw of monsters as PokemonData[]) {
  pokemonById.set(raw.id, raw);
  pokemonByName.set(raw.name.toLowerCase(), raw);
  if (raw.nameEs) pokemonByName.set(raw.nameEs.toLowerCase(), raw);
  if (raw.id < FORME_ID_THRESHOLD) baseIdByName.set(raw.name.toLowerCase(), raw.id);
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
 * National Pokédex number of a species — the id sprite URLs expect.
 * Base species map 1:1; battle formes (synthetic id >= 7000) resolve to their
 * base species by name ("Deoxys-Attack" → Deoxys → 386). Unknown → undefined.
 */
export function nationalDexId(speciesId: number): number | undefined {
  const data = pokemonById.get(speciesId);
  if (!data) return undefined;
  if (data.id < FORME_ID_THRESHOLD) return data.id;
  // Strip the forme suffix segment by segment so base names that themselves
  // contain hyphens ("Ho-Oh", "Porygon-Z") resolve before their suffix does.
  const parts = data.name.split('-');
  for (let keep = parts.length; keep >= 1; keep--) {
    const base = baseIdByName.get(parts.slice(0, keep).join('-').toLowerCase());
    if (base !== undefined) return base;
  }
  return undefined;
}

/**
 * Search Pokemon by partial name match (English or Spanish).
 * Normalizes hyphens/spaces so "rotom wash" matches "Rotom-Wash".
 * Returns results sorted alphabetically, limited to 20.
 * Target: <200ms on reasonable dataset sizes.
 */
export function searchPokemon(query: string): PokemonData[] {
  if (!query || query.length === 0) return [];

  const q = normalize(query);
  const results: PokemonData[] = [];

  for (const pokemon of pokemonById.values()) {
    if (
      normalize(pokemon.name).includes(q) ||
      (pokemon.nameEs && normalize(pokemon.nameEs).includes(q))
    ) {
      results.push(pokemon);
    }
  }

  results.sort((a, b) => a.name.localeCompare(b.name));
  return results.slice(0, 20);
}

/** Lowercase and replace hyphens with spaces for fuzzy name matching. */
function normalize(s: string): string {
  return s.toLowerCase().replace(/-/g, ' ');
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
