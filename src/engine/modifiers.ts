// PokeCalc — Damage modifiers (Gen 5 / PokeMMO)
// Each modifier returns a multiplier applied to base damage after random factor.

import { TypeName, Weather, Terrain, StatusName, MoveFlags } from './types';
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
  /** Effective move power (star/Facade overrides already applied). */
  basePower?: number;
  attackerItem?: string;
  attackerAbility?: string;
  attackerStatus?: StatusName;
  attackerCurrentHp?: number;
  attackerMaxHp?: number;
  defenderItem?: string;
  defenderAbility?: string;
  defenderStatus?: StatusName;
  /** Defender is at full HP (Multiscale gate; no current-HP input = full). */
  defenderAtFullHp?: boolean;
  moveName?: string;
  moveFlags?: MoveFlags;
  hasSecondary?: boolean;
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
  moveFlags?: MoveFlags,
): number {
  if (!item) return 1;

  const itemUpper = item.toUpperCase();

  if (itemUpper === 'CHOICE BAND' && isPhysical) return 1.5;
  if (itemUpper === 'CHOICE SPECS' && isSpecial) return 1.5;
  if (itemUpper === 'LIFE ORB') return 1.3;
  if (itemUpper === 'EXPERT BELT' && effectiveness > 1) return 1.2;
  if (itemUpper === 'MUSCLE BAND' && isPhysical) return 1.1;
  if (itemUpper === 'WISE GLASSES' && isSpecial) return 1.1;
  // Punching Glove: 1.1x but only for punch moves (gen56 checks move.flags.punch)
  if (itemUpper === 'PUNCHING GLOVE' && moveFlags?.punch) return 1.1;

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
 * Status/HP attack modifiers (verified against mmoshowdown gen56):
 * - atMods chain (mutually exclusive): Guts (1.5x physical while statused)
 *   or the starter-family HP boost (Blaze/Torrent/Overgrow/Swarm 1.5x when
 *   current HP <= 1/3 max)
 * - Burn halves physical damage independently, unless Guts or Facade
 * Flare Boost / Toxic Boost live in getBpModifier because the calc keeps them
 * in the same mutually-exclusive base-power chain as Technician.
 * Marvel Scale (defender, 1.5x Defense while statused) lives in index.ts
 * because it modifies the defense stat, not the damage product.
 */
export function getStatusModifier(
  status: StatusName | undefined,
  ability: string | undefined,
  moveName: string | undefined,
  isPhysical: boolean,
  moveType?: TypeName,
  currentHp?: number,
  maxHp?: number,
): number {
  const abil = (ability ?? '').toUpperCase();
  const move = (moveName ?? '').toUpperCase();
  let mod = 1;

  const gutsActive = abil === 'GUTS' && !!status && isPhysical;
  const hpBoostActive =
    currentHp != null &&
    maxHp != null &&
    currentHp * 3 <= maxHp &&
    ((abil === 'OVERGROW' && moveType === 'GRASS') ||
      (abil === 'BLAZE' && moveType === 'FIRE') ||
      (abil === 'TORRENT' && moveType === 'WATER') ||
      (abil === 'SWARM' && moveType === 'BUG'));

  if (gutsActive || hpBoostActive) mod *= 1.5;

  if (status === 'brn' && isPhysical && move !== 'FACADE' && abil !== 'GUTS') {
    mod *= 0.5;
  }

  return mod;
}

/**
 * Base-power ability modifiers (gen56 bpMods chains).
 *
 * Chain 1 is mutually exclusive — only the first match applies:
 *   Technician (BP <= 60) | Flare Boost (burned, special) |
 *   Toxic Boost (poisoned, physical) | Sand Force (sand, Rock/Ground/Steel) |
 *   Reckless (recoil/crash) | Iron Fist (punch)
 * Sheer Force and Sharpness are separate modifiers that stack with the chain.
 */
export function getBpModifier(ctx: {
  ability?: string;
  status?: StatusName;
  basePower?: number;
  moveName?: string;
  moveType: TypeName;
  weather?: Weather;
  isPhysical: boolean;
  isSpecial: boolean;
  moveFlags?: MoveFlags;
  hasSecondary?: boolean;
}): number {
  const abil = (ctx.ability ?? '').toUpperCase();
  const move = (ctx.moveName ?? '').toUpperCase();
  let mod = 1;

  if (
    (abil === 'TECHNICIAN' && ctx.basePower != null && ctx.basePower <= 60) ||
    (abil === 'FLARE BOOST' && ctx.status === 'brn' && !ctx.isPhysical) ||
    (abil === 'TOXIC BOOST' && (ctx.status === 'psn' || ctx.status === 'tox') && ctx.isPhysical)
  ) {
    mod *= 1.5;
  } else if (
    abil === 'SAND FORCE' &&
    ctx.weather === 'sand' &&
    (ctx.moveType === 'ROCK' || ctx.moveType === 'GROUND' || ctx.moveType === 'STEEL')
  ) {
    mod *= 1.5;
  } else if (
    (abil === 'RECKLESS' && (ctx.moveFlags?.recoil || ctx.moveFlags?.crash)) ||
    (abil === 'IRON FIST' && ctx.moveFlags?.punch)
  ) {
    mod *= 1.2;
  }

  if (abil === 'SHEER FORCE' && ctx.hasSecondary) mod *= 1.3;
  if (abil === 'SHARPNESS' && ctx.moveFlags?.slicing) mod *= 1.5;

  // Solar Beam: halved power outside sun (gen56: rain/sand/hail/snow)
  if (move === 'SOLAR BEAM' && ctx.weather && ctx.weather !== 'sun') mod *= 0.5;

  return mod;
}

/**
 * Ability/item immunities (gen56 line ~238): the move deals no damage.
 * Note: the defenderAbility in ctx must already account for the Mold Breaker
 * family (see index.ts) — those attackers ignore every ability checked here.
 */
export function isMoveImmune(ctx: ModifierContext, effectiveness: number): boolean {
  const abil = (ctx.defenderAbility ?? '').toUpperCase();
  const item = (ctx.defenderItem ?? '').toUpperCase();
  const type = ctx.moveType;

  if (effectiveness <= 1 && abil === 'WONDER GUARD') return true;
  if (type === 'GRASS' && abil === 'SAP SIPPER') return true;
  if (type === 'FIRE' && abil === 'FLASH FIRE') return true;
  if (
    type === 'WATER' &&
    (abil === 'DRY SKIN' || abil === 'STORM DRAIN' || abil === 'WATER ABSORB')
  ) {
    return true;
  }
  if (
    type === 'ELECTRIC' &&
    (abil === 'LIGHTNING ROD' || abil === 'MOTOR DRIVE' || abil === 'VOLT ABSORB')
  ) {
    return true;
  }
  if (type === 'GROUND' && abil === 'LEVITATE') return true;
  if (type === 'GROUND' && item === 'AIR BALLOON') return true;
  if (ctx.moveFlags?.sound && abil === 'SOUNDPROOF') return true;
  return false;
}

/**
 * Defender-side damage multipliers (gen56 dfMods/finalMods):
 * - Solid Rock/Filter: 0.75x from super-effective moves
 * - Thick Fat: 0.5x from Fire/Ice
 * - Heatproof: 0.5x from Fire; Dry Skin: 1.25x from Fire
 * - Multiscale: 0.5x only while at full HP (gen56 checks curHP === maxHP)
 */
export function getDefenderMultiplier(ctx: ModifierContext, effectiveness: number): number {
  const abil = (ctx.defenderAbility ?? '').toUpperCase();
  let mod = 1;

  if ((abil === 'SOLID ROCK' || abil === 'FILTER') && effectiveness > 1) mod *= 0.75;
  if (abil === 'THICK FAT' && (ctx.moveType === 'FIRE' || ctx.moveType === 'ICE')) mod *= 0.5;
  if (abil === 'HEATPROOF' && ctx.moveType === 'FIRE') mod *= 0.5;
  if (abil === 'DRY SKIN' && ctx.moveType === 'FIRE') mod *= 1.25;
  if (abil === 'MULTISCALE' && (ctx.defenderAtFullHp ?? true)) mod *= 0.5;

  return mod;
}

/**
 * Screen multipliers: 0.5x if Reflect (physical) or Light Screen (special)
 * is active on defender's side. Screens do not apply to critical hits (gen56).
 */
export function getScreenMultiplier(
  isPhysical: boolean,
  defenderHasReflect: boolean,
  defenderHasLightScreen: boolean,
  isCritical = false,
): number {
  if (isCritical) return 1;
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

  // Ability/item immunity (Levitate, Volt Absorb, Wonder Guard, Air Balloon, ...)
  if (isMoveImmune(ctx, effectiveness)) return 0;

  let mod = 1;
  mod *= getSTABMultiplier(ctx.isSTAB);
  mod *= effectiveness;
  mod *= getCriticalMultiplier(ctx.isCritical);
  mod *= getWeatherMultiplier(ctx.weather, ctx.moveType);
  mod *= getTerrainMultiplier(ctx.terrain, ctx.moveType);
  mod *= getDefenderMultiplier(ctx, effectiveness);
  mod *= getItemMultiplier(
    ctx.attackerItem,
    ctx.moveType,
    ctx.isPhysical,
    ctx.isSpecial,
    effectiveness,
    ctx.moveFlags,
  );
  mod *= getBpModifier({
    ability: ctx.attackerAbility,
    status: ctx.attackerStatus,
    basePower: ctx.basePower,
    moveName: ctx.moveName,
    moveType: ctx.moveType,
    weather: ctx.weather,
    isPhysical: ctx.isPhysical,
    isSpecial: ctx.isSpecial,
    moveFlags: ctx.moveFlags,
    hasSecondary: ctx.hasSecondary,
  });
  mod *= getStatusModifier(
    ctx.attackerStatus,
    ctx.attackerAbility,
    ctx.moveName,
    ctx.isPhysical,
    ctx.moveType,
    ctx.attackerCurrentHp,
    ctx.attackerMaxHp,
  );
  mod *= getScreenMultiplier(
    ctx.isPhysical,
    ctx.defenderSide?.isReflect ?? false,
    ctx.defenderSide?.isLightScreen ?? false,
    ctx.isCritical,
  );

  return mod;
}
