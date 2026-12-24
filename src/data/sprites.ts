// PokeCalc — Pokemon sprite URLs
// The app's first remote images: PokeAPI's official artwork, served from
// GitHub raw and cached by React Native's image pipeline. Callers render a
// placeholder until the sprite arrives or when it cannot be fetched offline.

import { nationalDexId } from './pokemon';

const SPRITE_BASE =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';

/**
 * Sprite URL for a species, or null when it has no Pokédex number
 * (unknown id, or a forme whose base species is missing from the dataset).
 */
export function spriteUrl(speciesId: number): string | null {
  const dexId = nationalDexId(speciesId);
  return dexId ? `${SPRITE_BASE}/${dexId}.png` : null;
}
