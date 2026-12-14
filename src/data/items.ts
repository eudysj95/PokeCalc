// PokeCalc — Item data layer
// Lookup by name, search by name (English or Spanish)

import { ItemData } from '../engine/types';
import itemsRaw from './raw/items.json';

// In-memory indexes
const itemsById = new Map<number, ItemData>();
const itemsByName = new Map<string, ItemData>(); // lowercased EN name

for (const raw of itemsRaw as ItemData[]) {
  itemsById.set(raw.id, raw);
  itemsByName.set(raw.name.toLowerCase(), raw);
}

/**
 * Look up an item by exact English name (case-insensitive).
 */
export function lookupItemByName(name: string): ItemData | undefined {
  return itemsByName.get(name.toLowerCase());
}

/**
 * Search items by partial name match, in English or Spanish.
 * Returns results sorted alphabetically, limited to 20.
 */
export function searchItems(query: string): ItemData[] {
  if (!query || query.length === 0) return [];

  const q = query.toLowerCase();
  const results: ItemData[] = [];

  for (const item of itemsByName.values()) {
    const es = item.nameEs?.toLowerCase() ?? '';
    if (item.name.toLowerCase().includes(q) || (es && es.includes(q))) {
      results.push(item);
    }
  }

  results.sort((a, b) => (a.nameEs ?? a.name).localeCompare(b.nameEs ?? b.name));
  return results.slice(0, 20);
}

/**
 * Get all items (for full list / dropdown).
 */
export function getAllItems(): ItemData[] {
  return Array.from(itemsById.values()).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Get total number of items in dataset.
 */
export function getItemCount(): number {
  return itemsById.size;
}
