// PokeCalc — 17-type effectiveness chart (Gen 5 / PokeMMO, no Fairy)
// Multipliers: 0 = immune, 0.5 = not very effective, 1 = neutral, 2 = super effective

import { TypeName } from '../engine/types';

type EffectivenessMap = Partial<Record<TypeName, number>>;

const CHART: Record<TypeName, EffectivenessMap> = {
  NORMAL: {
    ROCK: 0.5,
    STEEL: 0.5,
    GHOST: 0,
  },
  FIRE: {
    FIRE: 0.5,
    WATER: 0.5,
    GRASS: 2,
    ICE: 2,
    BUG: 2,
    ROCK: 0.5,
    DRAGON: 0.5,
    STEEL: 2,
  },
  WATER: {
    FIRE: 2,
    WATER: 0.5,
    GRASS: 0.5,
    GROUND: 2,
    ROCK: 2,
    DRAGON: 0.5,
  },
  GRASS: {
    FIRE: 0.5,
    WATER: 2,
    GRASS: 0.5,
    POISON: 0.5,
    GROUND: 2,
    FLYING: 0.5,
    BUG: 0.5,
    ROCK: 2,
    DRAGON: 0.5,
    STEEL: 0.5,
  },
  ELECTRIC: {
    WATER: 2,
    GRASS: 0.5,
    ELECTRIC: 0.5,
    GROUND: 0,
    FLYING: 2,
    DRAGON: 0.5,
  },
  ICE: {
    FIRE: 0.5,
    WATER: 0.5,
    GRASS: 2,
    ICE: 0.5,
    GROUND: 2,
    FLYING: 2,
    DRAGON: 2,
    STEEL: 0.5,
  },
  FIGHTING: {
    NORMAL: 2,
    ICE: 2,
    POISON: 0.5,
    FLYING: 0.5,
    PSYCHIC: 0.5,
    BUG: 0.5,
    ROCK: 2,
    GHOST: 0,
    DARK: 2,
    STEEL: 2,
  },
  POISON: {
    GRASS: 2,
    POISON: 0.5,
    GROUND: 0.5,
    ROCK: 0.5,
    GHOST: 0.5,
    STEEL: 0,
  },
  GROUND: {
    FIRE: 2,
    GRASS: 0.5,
    ELECTRIC: 2,
    POISON: 2,
    FLYING: 0,
    BUG: 0.5,
    ROCK: 2,
    STEEL: 2,
  },
  FLYING: {
    GRASS: 2,
    ELECTRIC: 0.5,
    FIGHTING: 2,
    BUG: 2,
    ROCK: 0.5,
    STEEL: 0.5,
  },
  PSYCHIC: {
    FIGHTING: 2,
    POISON: 2,
    PSYCHIC: 0.5,
    DARK: 0,
    STEEL: 0.5,
  },
  BUG: {
    FIRE: 0.5,
    GRASS: 2,
    FIGHTING: 0.5,
    POISON: 0.5,
    FLYING: 0.5,
    PSYCHIC: 2,
    GHOST: 0.5,
    DARK: 2,
    STEEL: 0.5,
  },
  ROCK: {
    FIRE: 2,
    ICE: 2,
    FIGHTING: 0.5,
    GROUND: 0.5,
    FLYING: 2,
    BUG: 2,
    STEEL: 0.5,
  },
  GHOST: {
    NORMAL: 0,
    PSYCHIC: 2,
    GHOST: 2,
    STEEL: 0.5,
    DARK: 0.5,
  },
  DRAGON: {
    DRAGON: 2,
    STEEL: 0.5,
  },
  DARK: {
    FIGHTING: 0.5,
    PSYCHIC: 2,
    GHOST: 2,
    STEEL: 0.5,
    DARK: 0.5,
  },
  STEEL: {
    FIRE: 0.5,
    WATER: 0.5,
    ELECTRIC: 0.5,
    ICE: 2,
    ROCK: 2,
    STEEL: 0.5,
  },
};

/**
 * Returns the type effectiveness multiplier of an attacking type
 * against a defending type. Defaults to 1 (neutral).
 */
export function getTypeEffectiveness(
  attackType: TypeName,
  defendType: TypeName,
): number {
  return CHART[attackType]?.[defendType] ?? 1;
}

/**
 * Returns combined effectiveness against dual-typed Pokemon.
 * Multiplies both type matchups together (e.g. 2 * 0.5 = 1).
 */
export function getDualTypeEffectiveness(
  attackType: TypeName,
  defendTypes: TypeName[],
): number {
  return defendTypes.reduce(
    (mult, defType) => mult * getTypeEffectiveness(attackType, defType),
    1,
  );
}

export default CHART;
