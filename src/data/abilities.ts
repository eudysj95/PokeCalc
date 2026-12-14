// PokeCalc — Ability data layer
// Lookup by name, search by name (English or Spanish)

import { AbilityData } from '../engine/types';
import abilitiesRaw from './raw/abilities.json';

// In-memory indexes
const abilitiesByName = new Map<string, AbilityData>(); // lowercased EN name

for (const raw of abilitiesRaw as AbilityData[]) {
  abilitiesByName.set(raw.name.toLowerCase(), raw);
}

/**
 * Look up an ability by exact English name (case-insensitive).
 */
export function lookupAbilityByName(name: string): AbilityData | undefined {
  return abilitiesByName.get(name.toLowerCase());
}

/**
 * Search abilities by partial name match, in English or Spanish.
 * Returns results sorted alphabetically, limited to 20.
 */
export function searchAbilities(query: string): AbilityData[] {
  if (!query || query.length === 0) return [];

  const q = query.toLowerCase();
  const results: AbilityData[] = [];

  for (const ability of abilitiesByName.values()) {
    const es = ability.nameEs?.toLowerCase() ?? '';
    if (ability.name.toLowerCase().includes(q) || (es && es.includes(q))) {
      results.push(ability);
    }
  }

  results.sort((a, b) => (a.nameEs ?? a.name).localeCompare(b.nameEs ?? b.name));
  return results.slice(0, 20);
}

/**
 * Get all abilities (for full list / dropdown).
 */
export function getAllAbilities(): AbilityData[] {
  return Array.from(abilitiesByName.values()).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Get total number of abilities in dataset.
 */
export function getAbilityCount(): number {
  return abilitiesByName.size;
}
