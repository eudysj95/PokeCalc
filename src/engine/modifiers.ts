// PokeCalc — Damage modifiers (Gen 5 / PokeMMO)
// Each modifier returns a multiplier applied to base damage after random factor.

import { TypeName, Weather, Terrain, StatusName } from './types';
import { getDualTypeEffectiveness } from '../data/types-chart';

export interface ModifierContext {
  attackerType1: TypeName;
  attackerType2?: TypeName;
  moveType: TypeName;
  defenderTypes: TypeName[];
  weather?: Weather;
  terrain?: Terrain;
  isSTAB: boolean;
  isCritical: boolean;
  attackerItem?: string;
  attackerAbility?: string;
  attackerStatus?: StatusName;
  defenderItem?: string;
  defenderAbility?: string;
  defenderStatus?: StatusName;
  moveName?: string;
  isPhysical: boolean;
  isSpecial: boolean;
  defenderSide: {
    isReflect?: boolean;
    isLightScreen?: boolean;
  };
}

/**
 * STAB (Same Type Attack Bonus): 1.5x if move type matches attacker type.
 * PokeMMO Gen 5: no Adaptability — always 1.5x.
 */
export function getSTABMultiplier(isSTAB: boolean): number {
  return isSTAB ? 1.5 : 1;
}

/**
 * Type effectiveness multiplier against the defender.
 */
export function getTypeEffectivenessMultiplier(
  moveType: TypeName,
  defenderTypes: TypeName[],
): number {
  return getDualTypeEffectiveness(moveType, defenderTypes);
}

/**
 * Critical hit: 2x in Gen 5.
 */
export function getCriticalMultiplier(isCritical: boolean): number {
  // PokeMMO uses the modern 1.5x crit multiplier (not Gen 5's 2x).
  return isCritical ? 1.5 : 1;
}

/**
 * Weather modifiers:
 * - Rain: Water +1.5x, Fire -0.5x
 * - Sun: Fire +1.5x, Water -0.5x
 * - Sand/Hail: no offensive modifier
 */
export function getWeatherMultiplier(
  weather: Weather | undefined,
  moveType: TypeName,
): number {
  if (!weather) return 1;
  if (weather === 'rain' && moveType === 'WATER') return 1.5;
  if (weather === 'rain' && moveType === 'FIRE') return 0.5;
  if (weather === 'sun' && moveType === 'FIRE') return 1.5;
  if (weather === 'sun' && moveType === 'WATER') return 0.5;
  return 1;
}

/**
 * Item-based damage multipliers (PokeMMO items).
 */
export function getItemMultiplier(
  item: string | undefined,
  moveType: TypeName,
  isPhysical: boolean,
  isSpecial: boolean,
  effectiveness: number,
): number {
  if (!item) return 1;

  const itemUpper = item.toUpperCase();

  if (itemUpper === 'CHOICE BAND' && isPhysical) return 1.5;
  if (itemUpper === 'CHOICE SPECS' && isSpecial) return 1.5;
  if (itemUpper === 'LIFE ORB') return 1.3;
  if (itemUpper === 'EXPERT BELT' && effectiveness > 1) return 1.2;
  if (itemUpper === 'MUSCLE BAND' && isPhysical) return 1.1;
  if (itemUpper === 'WISE GLASSES' && isSpecial) return 1.1;
  if (itemUpper === 'PUNCHING GLOVE') return 1.1;

  // Type-boosting items: 1.2x for matching type
  const typeBoostItems: Partial<Record<string, TypeName>> = {
    'MYSTIC WATER': 'WATER',
    'CHARCOAL': 'FIRE',
    'MIRACLE SEED': 'GRASS',
    'MAGNET': 'ELECTRIC',
    'NEVER-MELT ICE': 'ICE',
    'BLACK BELT': 'FIGHTING',
    'POISON BARB': 'POISON',
    'SOFT SAND': 'GROUND',
    'SHARP BEAK': 'FLYING',
    'TWISTED SPOON': 'PSYCHIC',
    'SILVER POWDER': 'BUG',
    'HARD ROCK': 'ROCK',
    'SPELL TAG': 'GHOST',
    'DRAGON FANG': 'DRAGON',
    'BLACK GLASSES': 'DARK',
    'METAL COAT': 'STEEL',
  };

  const boostType = typeBoostItems[itemUpper];
  if (boostType && moveType === boostType) return 1.2;

  // GEM: same-type 1.5x (consumed on use)
  if (itemUpper === 'GEM') return 1.5;
  if (itemUpper === `${moveType} GEM`) return 1.5;

  return 1;
}

/**
 * Ability-based damage multipliers.
 */
export function getAbilityMultiplier(
  ability: string | undefined,
  moveType: TypeName,
): number {
  if (!ability) return 1;
  const abil = ability.toUpperCase();

  // Type-boosting abilities: 1.3x for matching type
  const typeBoostAbilities: Partial<Record<string, TypeName>> = {
    'BLAZE': 'FIRE',
    'TORRENT': 'WATER',
    'OVERGROW': 'GRASS',
  };

  const boostType = typeBoostAbilities[abil];
  if (boostType && moveType === boostType) return 1.3;

  // Sheer Force: 1.3x for moves with secondary effects (simplified)
  if (abil === 'SHEER FORCE') return 1.3;

  return 1;
}

/**
 * Status-condition damage modifiers (verified against mmoshowdown gen56):
 * - Burn halves physical damage, unless the attacker has Guts or uses Facade.
 * - Guts: 1.5x Attack on physical moves while statused (and ignores burn).
 * - Flare Boost: 1.5x on special moves while burned.
 * - Toxic Boost: 1.5x on physical moves while poisoned.
 * Marvel Scale (defender, 1.5x Defense while statused) lives in index.ts
 * because it modifies the defense stat, not the damage product.
 */
export function getStatusModifier(
  status: StatusName | undefined,
  ability: string | undefined,
  moveName: string | undefined,
  isPhysical: boolean,
): number {
  if (!status) return 1;
  const abil = (ability ?? '').toUpperCase();
  const move = (moveName ?? '').toUpperCase();
  let mod = 1;

  if (abil === 'GUTS' && isPhysical) {
    mod *= 1.5;
  } else if (status === 'brn' && isPhysical && move !== 'FACADE') {
    mod *= 0.5;
  }

  if (abil === 'FLARE BOOST' && status === 'brn' && !isPhysical) mod *= 1.5;
  if (abil === 'TOXIC BOOST' && (status === 'psn' || status === 'tox') && isPhysical) mod *= 1.5;

  return mod;
}

/**
 * Screen multipliers: 0.5x if Reflect (physical) or Light Screen (special)
 * is active on defender's side.
 */
export function getScreenMultiplier(
  isPhysical: boolean,
  defenderHasReflect: boolean,
  defenderHasLightScreen: boolean,
): number {
  if (isPhysical && defenderHasReflect) return 0.5;
  if (!isPhysical && defenderHasLightScreen) return 0.5;
  return 1;
}

/**
 * Terrain multipliers (Gen 5+):
 * - Electric Terrain: Electric moves 1.3x
 * - Grassy Terrain: Grass moves 1.3x, Earthquake 0.5x
 * - Psychic Terrain: Psychic moves 1.3x
 */
export function getTerrainMultiplier(
  terrain: Terrain | undefined,
  moveType: TypeName,
): number {
  if (!terrain) return 1;
  if (terrain === 'electric' && moveType === 'ELECTRIC') return 1.3;
  if (terrain === 'grassy' && moveType === 'GRASS') return 1.3;
  if (terrain === 'grassy' && moveType === 'GROUND') return 0.5;
  if (terrain === 'psychic' && moveType === 'PSYCHIC') return 1.3;
  return 1;
}

/**
 * Calculate the combined modifier (before random factor).
 * This is the product of all deterministic multipliers.
 */
export function calcCombinedModifier(ctx: ModifierContext): number {
  const effectiveness = getTypeEffectivenessMultiplier(ctx.moveType, ctx.defenderTypes);

  // If type immune, no damage
  if (effectiveness === 0) return 0;

  let mod = 1;
  mod *= getSTABMultiplier(ctx.isSTAB);
  mod *= effectiveness;
  mod *= getCriticalMultiplier(ctx.isCritical);
  mod *= getWeatherMultiplier(ctx.weather, ctx.moveType);
  mod *= getTerrainMultiplier(ctx.terrain, ctx.moveType);
  mod *= getItemMultiplier(
    ctx.attackerItem,
    ctx.moveType,
    ctx.isPhysical,
    ctx.isSpecial,
    effectiveness,
  );
  mod *= getAbilityMultiplier(ctx.attackerAbility, ctx.moveType);
  mod *= getStatusModifier(
    ctx.attackerStatus,
    ctx.attackerAbility,
    ctx.moveName,
    ctx.isPhysical,
  );
  mod *= getScreenMultiplier(
    ctx.isPhysical,
    ctx.defenderSide?.isReflect ?? false,
    ctx.defenderSide?.isLightScreen ?? false,
  );

  return mod;
}
