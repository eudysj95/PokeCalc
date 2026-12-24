// PokeCalc — Damage modifier stages (Gen 5 / PokeMMO)
//
// Ported from smogon/damage-calc calc/src/mechanics/gen56.ts (the reference
// the golden tests reproduce). Each builder returns an INTEGER modifier array
// in reference order; the engine folds each stage with chainMods() at its own
// rounding boundary:
//
//   bpMods  → base power     chainMods(bpMods, 41, 2097152)
//   atMods  → attack stat    chainMods(atMods, 410, 131072)
//   dfMods  → defense stat   chainMods(dfMods, 410, 131072)
//   finalMods → per roll     chainMods(finalMods, 41, 131072)
//
// STAB, type effectiveness and burn are NOT here: they run per damage roll
// inside getFinalDamage(), between the random factor and the final chain.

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
  /** RAW move power (star override applied, Facade/SolarBeam NOT yet). */
  basePower?: number;
  attackerItem?: string;
  attackerAbility?: string;
  attackerStatus?: StatusName;
  attackerCurrentHp?: number;
  attackerMaxHp?: number;
  /** Species names — needed by species-bound items (Soul Dew, ...). */
  attackerName?: string;
  defenderName?: string;
  /** Defender can still evolve (Eviolite gate). */
  defenderNfe?: boolean;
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

const isLatiosFamily = (name?: string) => name === 'Latios' || name === 'Latias';

/**
 * STAB integer mod (gen56 getStabMod): 6144 = 1.5x, 4096 = no STAB.
 * PokeMMO: no Adaptability — always the flat 1.5x.
 */
export function getStabMod(isSTAB: boolean): number {
  return isSTAB ? 6144 : 4096;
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
 * Critical hit multiplier applied to BASE damage (PokeMMO uses the modern
 * 1.5x, not Gen 5's 2x — see engine deviations note in index.ts).
 */
export function getCriticalMultiplier(isCritical: boolean): number {
  return isCritical ? 1.5 : 1;
}

/**
 * Weather multipliers, applied to BASE damage with pokeRound:
 * - Rain: Water +1.5x, Fire -0.5x
 * - Sun: Fire +1.5x, Water -0.5x
 * - Sand/Hail/Snow: no offensive modifier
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
 * Screen multipliers: 0.5x if Reflect (physical) or Light Screen (special)
 * is active on defender's side. Screens do not apply to critical hits.
 * Consumed by getFinalMods() (0.5 → integer mod 2048).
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
 * Consumed by getBpMods() (1.3 → integer mod 5325, 0.5 → 2048).
 * NOTE: the reference gen56 calc uses 1.5x for gens ≤7 terrain boosts;
 * this app keeps its original 1.3x (gen8+ value) — see deviations note.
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
 * Burn halves physical damage per roll, unless Guts or Facade.
 * Kept separate from the atMods stage: in gen56 the random factor is applied
 * before burn, so it CANNOT ride the attack-stat chain.
 */
export function isBurnApplied(
  status: StatusName | undefined,
  ability: string | undefined,
  moveName: string | undefined,
  isPhysical: boolean,
): boolean {
  const abil = (ability ?? '').toUpperCase();
  const move = (moveName ?? '').toUpperCase();
  return status === 'brn' && isPhysical && move !== 'FACADE' && abil !== 'GUTS';
}

/**
 * Ability/item immunities (gen56): the move deals no damage.
 * ctx.defenderAbility must already account for the Mold Breaker family
 * (see index.ts) — those attackers ignore every ability checked here.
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

/** 1.2x type-boosting held items (gen56 getItemBoostType). */
const TYPE_BOOST_ITEMS: Record<string, TypeName> = {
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

/** Type-resist berries → the type they halve (gen56 getBerryResistType). */
const RESIST_BERRIES: Record<string, TypeName> = {
  'OCCA BERRY': 'FIRE',
  'PASSHO BERRY': 'WATER',
  'RINDO BERRY': 'GRASS',
  'WACAN BERRY': 'ELECTRIC',
  'YACHE BERRY': 'ICE',
  'CHOPLE BERRY': 'FIGHTING',
  'SHUCA BERRY': 'GROUND',
  'COBA BERRY': 'FLYING',
  'PAYAPA BERRY': 'PSYCHIC',
  'TANGA BERRY': 'BUG',
  'CHARTI BERRY': 'ROCK',
  'KEBIA BERRY': 'POISON',
  'KASIB BERRY': 'GHOST',
  'HABAN BERRY': 'DRAGON',
  'COLBUR BERRY': 'DARK',
  'BABIRI BERRY': 'STEEL',
};

/**
 * Stage 1 — base-power modifiers (gen56 calculateBPModsBWXY).
 * Order matters: the first group is mutually exclusive (if/else-if), every
 * later entry stacks. Applied with chainMods(bpMods, 41, 2097152).
 */
export function getBpMods(ctx: ModifierContext): number[] {
  const mods: number[] = [];
  const abil = (ctx.attackerAbility ?? '').toUpperCase();
  const defAbil = (ctx.defenderAbility ?? '').toUpperCase();
  const item = (ctx.attackerItem ?? '').toUpperCase();
  const move = (ctx.moveName ?? '').toUpperCase();
  const power = ctx.basePower ?? 0;
  const status = ctx.attackerStatus;

  // Mutually exclusive chain — first match wins
  if (
    (abil === 'TECHNICIAN' && power <= 60) ||
    (abil === 'FLARE BOOST' && status === 'brn' && !ctx.isPhysical) ||
    (abil === 'TOXIC BOOST' && (status === 'psn' || status === 'tox') && ctx.isPhysical)
  ) {
    mods.push(6144);
  } else if (
    abil === 'SAND FORCE' &&
    ctx.weather === 'sand' &&
    (ctx.moveType === 'ROCK' || ctx.moveType === 'GROUND' || ctx.moveType === 'STEEL')
  ) {
    mods.push(5325);
  } else if (
    (abil === 'RECKLESS' && (ctx.moveFlags?.recoil || ctx.moveFlags?.crash)) ||
    (abil === 'IRON FIST' && ctx.moveFlags?.punch)
  ) {
    mods.push(4915);
  }

  if (item === 'PUNCHING GLOVE' && ctx.moveFlags?.punch) mods.push(4506);

  // Defender ability nerfs/buffs on Fire (gen56: bp stage, not final stage)
  if (defAbil === 'HEATPROOF' && ctx.moveType === 'FIRE') {
    mods.push(2048);
  } else if (defAbil === 'DRY SKIN' && ctx.moveType === 'FIRE') {
    mods.push(5120);
  }

  if (abil === 'SHEER FORCE' && ctx.hasSecondary) mods.push(5325);

  // Attacker items — one of: type boost | Muscle Band/Wise Glasses | GEM
  const boostType = TYPE_BOOST_ITEMS[item];
  if (boostType && boostType === ctx.moveType) {
    mods.push(4915);
  } else if (
    (item === 'MUSCLE BAND' && ctx.isPhysical) ||
    (item === 'WISE GLASSES' && ctx.isSpecial)
  ) {
    mods.push(4505);
  } else if (item === 'GEM' || item === `${ctx.moveType} GEM`) {
    mods.push(6144);
  }

  if (
    move === 'FACADE' &&
    (status === 'brn' || status === 'par' || status === 'psn' || status === 'tox')
  ) {
    mods.push(8192);
  }
  // Solar Beam: halved power outside sun (gen56: rain/sand/hail/snow)
  if (move === 'SOLAR BEAM' && ctx.weather && ctx.weather !== 'sun') {
    mods.push(2048);
  }

  if (abil === 'SHARPNESS' && ctx.moveFlags?.slicing) mods.push(6144);

  // Terrain (offensive) — value kept as the app's modern 1.3x; see deviations
  const terrainMod = Math.round(getTerrainMultiplier(ctx.terrain, ctx.moveType) * 4096);
  if (terrainMod !== 4096) mods.push(terrainMod);

  return mods;
}

/**
 * Stage 2 — attack-stat modifiers (gen56 calculateAtModsBWXY).
 * Note Thick Fat lives HERE (defender side, halves Fire/Ice attack stat),
 * not in the final chain. Applied with chainMods(atMods, 410, 131072).
 */
export function getAtMods(ctx: ModifierContext): number[] {
  const mods: number[] = [];
  const abil = (ctx.attackerAbility ?? '').toUpperCase();
  const defAbil = (ctx.defenderAbility ?? '').toUpperCase();
  const item = (ctx.attackerItem ?? '').toUpperCase();

  if (defAbil === 'THICK FAT' && (ctx.moveType === 'FIRE' || ctx.moveType === 'ICE')) {
    mods.push(2048);
  }

  // Guts or starter-family HP boost (mutually exclusive in gen56)
  const gutsActive = abil === 'GUTS' && !!ctx.attackerStatus && ctx.isPhysical;
  const hpBoostActive =
    ctx.attackerCurrentHp != null &&
    ctx.attackerMaxHp != null &&
    ctx.attackerCurrentHp * 3 <= ctx.attackerMaxHp &&
    ((abil === 'OVERGROW' && ctx.moveType === 'GRASS') ||
      (abil === 'BLAZE' && ctx.moveType === 'FIRE') ||
      (abil === 'TORRENT' && ctx.moveType === 'WATER') ||
      (abil === 'SWARM' && ctx.moveType === 'BUG'));

  if (gutsActive || hpBoostActive) {
    mods.push(6144);
  }

  if (item === 'CHOICE BAND' && ctx.isPhysical) {
    mods.push(6144);
  } else if (item === 'CHOICE SPECS' && ctx.isSpecial) {
    mods.push(6144);
  } else if (item === 'SOUL DEW' && isLatiosFamily(ctx.attackerName) && ctx.isSpecial) {
    mods.push(6144);
  }

  return mods;
}

/**
 * Stage 3 — defense-stat modifiers (gen56 calculateDfModsBWXY).
 * Weather defense boosts (sandstorm Rock SpD / snow Ice Def) are applied
 * directly to the stat BEFORE this chain, like the reference.
 * Applied with chainMods(dfMods, 410, 131072).
 */
export function getDfMods(ctx: ModifierContext): number[] {
  const mods: number[] = [];
  const defAbil = (ctx.defenderAbility ?? '').toUpperCase();
  const item = (ctx.defenderItem ?? '').toUpperCase();

  if (defAbil === 'MARVEL SCALE' && ctx.defenderStatus && ctx.isPhysical) {
    mods.push(6144);
  }

  // One defender item at a time
  if (item === 'EVIOLITE' && ctx.defenderNfe) {
    mods.push(6144);
  } else if (item === 'ASSAULT VEST' && !ctx.isPhysical) {
    mods.push(6144);
  } else if (item === 'SOUL DEW' && isLatiosFamily(ctx.defenderName) && !ctx.isPhysical) {
    mods.push(6144);
  }

  return mods;
}

/**
 * Stage 4 — final per-roll modifiers (gen56 calculateFinalModsBWXY).
 * Runs inside getFinalDamage() AFTER the roll, STAB, effectiveness and burn.
 * Applied with chainMods(finalMods, 41, 131072).
 */
export function getFinalMods(ctx: ModifierContext): number[] {
  const mods: number[] = [];
  const effectiveness = getTypeEffectivenessMultiplier(ctx.moveType, ctx.defenderTypes);
  const abil = (ctx.attackerAbility ?? '').toUpperCase();
  const defAbil = (ctx.defenderAbility ?? '').toUpperCase();
  const item = (ctx.attackerItem ?? '').toUpperCase();

  const screen = getScreenMultiplier(
    ctx.isPhysical,
    ctx.defenderSide?.isReflect ?? false,
    ctx.defenderSide?.isLightScreen ?? false,
    ctx.isCritical,
  );
  if (screen !== 1) mods.push(Math.round(screen * 4096)); // 0.5 → 2048

  if (defAbil === 'MULTISCALE' && (ctx.defenderAtFullHp ?? true)) mods.push(2048);

  if (abil === 'TINTED LENS' && effectiveness < 1) mods.push(8192);
  if (abil === 'SNIPER' && ctx.isCritical) mods.push(6144);

  if ((defAbil === 'SOLID ROCK' || defAbil === 'FILTER') && effectiveness > 1) {
    mods.push(3072);
  }

  if (item === 'EXPERT BELT' && effectiveness > 1) {
    mods.push(4915);
  } else if (item === 'LIFE ORB') {
    mods.push(5324);
  }

  // Type-resist berry: halves a super-effective hit of the matching type
  const berryType = RESIST_BERRIES[item];
  if (berryType && berryType === ctx.moveType && effectiveness > 1) mods.push(2048);

  return mods;
}
