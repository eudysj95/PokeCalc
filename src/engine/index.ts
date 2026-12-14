// PokeCalc — Public calculate() function
// Composes formula + modifiers, returns DamageResult with 16 rolls + KO%

import {
  PokemonInput,
  MoveInput,
  FieldState,
  DamageResult,
  PokemonData,
  MoveData,
  StatName,
  TypeName,
  DEFAULT_FIELD,
} from './types';
import { calcBaseDamage, calcStat, getNatureMultiplier, getRandomRolls, getStageMultiplier, getEffectiveSpeed } from './formulas';
import {
  calcCombinedModifier,
  ModifierContext,
  getTypeEffectivenessMultiplier,
  getSTABMultiplier,
} from './modifiers';
import { lookupPokemon } from '../data/pokemon';
import { lookupMove } from '../data/moves';

/**
 * Look up a Pokemon's computed stat from raw data + input.
 */
function resolveStat(
  statName: StatName,
  pokemonData: PokemonData,
  input: PokemonInput,
): number {
  const base = pokemonData.baseStats[statName];
  const iv = input.ivs[statName] ?? 31;
  const ev = input.evs[statName] ?? 0;
  const natureMult = getNatureMultiplier(input.nature, statName);
  return calcStat(statName, base, iv, ev, input.level, natureMult);
}

/**
 * Build a human-readable description string.
 */
function buildDescription(
  attackerData: PokemonData,
  defenderData: PokemonData,
  moveData: MoveData,
  attackerInput: PokemonInput,
): string {
  const atkStat = attackerInput.isCritical ? 'Atk' : (moveData.category === 'physical' ? 'Atk' : 'SpA');
  const natureStr = attackerInput.nature.toUpperCase().slice(0, 3);
  const itemStr = attackerInput.item ? ` ${attackerInput.item}` : '';
  const starStr = moveData.isStar ? ' ★' : '';

  return `${attackerData.name} ${moveData.name}${starStr} vs. ${defenderData.name}`;
}

/**
 * Calculate KO percentage given the max damage roll and defender HP.
 * Simple formula: if max >= defender HP, KO%. Otherwise 0%.
 * For accurate KO%, need to count how many of 16 rolls >= HP.
 */
function calcKoPct(rolls: number[], defenderHp: number): number {
  if (defenderHp <= 0) return 100;
  const koCount = rolls.filter((r) => r >= defenderHp).length;
  return Math.round((koCount / rolls.length) * 100);
}

/**
 * Main damage calculation function.
 * Composes Gen 5 base formula + all modifiers.
 */
export function calculate(
  attackerInput: PokemonInput,
  defenderInput: PokemonInput,
  moveInput: MoveInput,
  field: FieldState = DEFAULT_FIELD,
): DamageResult {
  // Look up Pokemon and move data
  const attackerData = lookupPokemon(attackerInput.speciesId);
  const defenderData = lookupPokemon(defenderInput.speciesId);
  const moveData = lookupMove(moveInput.moveId, moveInput.isStar);

  if (!attackerData) {
    return { rolls: [], min: 0, max: 0, koPct: 0, defenderHp: 0, description: `Unknown Pokemon #${attackerInput.speciesId}` };
  }
  if (!defenderData) {
    return { rolls: [], min: 0, max: 0, koPct: 0, defenderHp: 0, description: `Unknown defender #${defenderInput.speciesId}` };
  }
  if (!moveData) {
    return { rolls: [], min: 0, max: 0, koPct: 0, defenderHp: 0, description: `Unknown move #${moveInput.moveId}` };
  }

  // Defender max HP (used for KO% and the HP/% display)
  const defenderHp = resolveStat('hp', defenderData, defenderInput);
  const attackerHp = resolveStat('hp', attackerData, attackerInput);

  // Current HP (omitted input = full HP). KO% rolls against the current HP;
  // Multiscale and the starter-family boosts read these values.
  const defenderCurrentHp = Math.max(
    0,
    Math.min(defenderHp, defenderInput.currentHp ?? defenderHp),
  );
  const attackerCurrentHp = Math.max(
    0,
    Math.min(attackerHp, attackerInput.currentHp ?? attackerHp),
  );

  // Effective speeds for the turn-order display (gen56 getFinalSpeed)
  const attackerSpeed = getEffectiveSpeed({
    base: attackerData.baseStats.speed,
    iv: attackerInput.ivs.speed ?? 31,
    ev: attackerInput.evs.speed ?? 0,
    level: attackerInput.level,
    nature: attackerInput.nature,
    stage: attackerInput.stages?.speed ?? 0,
    ability: attackerInput.ability,
    item: attackerInput.item,
    status: attackerInput.status,
    tailwind: field.attackerSide.isTailwind,
    weather: field.weather,
  });
  const defenderSpeed = getEffectiveSpeed({
    base: defenderData.baseStats.speed,
    iv: defenderInput.ivs.speed ?? 31,
    ev: defenderInput.evs.speed ?? 0,
    level: defenderInput.level,
    nature: defenderInput.nature,
    stage: defenderInput.stages?.speed ?? 0,
    ability: defenderInput.ability,
    item: defenderInput.item,
    status: defenderInput.status,
    tailwind: field.defenderSide.isTailwind,
    weather: field.weather,
  });
  const fasterName =
    attackerSpeed > defenderSpeed
      ? attackerData.name
      : defenderSpeed > attackerSpeed
        ? defenderData.name
        : undefined;

  // Resolve stats
  const isPhysical = moveData.category === 'physical';
  const isSpecial = moveData.category === 'special';
  const atkStatName: StatName = isPhysical ? 'attack' : 'spattack';
  const defStatName: StatName = isPhysical ? 'defense' : 'spdefense';

  let attack = resolveStat(atkStatName, attackerData, attackerInput);
  let defense = resolveStat(defStatName, defenderData, defenderInput);

  // Combat stat stages (-6..+6) applied to the relevant stat
  attack = Math.floor(attack * getStageMultiplier(attackerInput.stages?.[atkStatName] ?? 0));
  defense = Math.floor(defense * getStageMultiplier(defenderInput.stages?.[defStatName] ?? 0));

  // Soul Dew: Latios/Latias get 1.5x SpA on special moves (gen56 atMods)
  if (
    !isPhysical &&
    (attackerData.name === 'Latios' || attackerData.name === 'Latias') &&
    (attackerInput.item ?? '').toUpperCase() === 'SOUL DEW'
  ) {
    attack = Math.floor(attack * 1.5);
  }

  // Mold Breaker family ignores the defender's ability for defensive effects
  // (gen56 clears every ability the reference calc lists as ignorable).
  const ignoreDefenderAbility = ['MOLD BREAKER', 'TERAVOLT', 'TURBOBLAZE'].includes(
    (attackerInput.ability ?? '').toUpperCase(),
  );
  const effectiveDefenderAbility = ignoreDefenderAbility ? undefined : defenderInput.ability;

  // Weather defense boosts applied directly to the stat (gen56):
  // Sandstorm: Rock SpD x1.5 on special hits; Snow: Ice Def x1.5 on physical
  if (field.weather === 'sand' && defenderData.types.includes('ROCK') && !isPhysical) {
    defense = Math.floor(defense * 1.5);
  }
  if (field.weather === 'snow' && defenderData.types.includes('ICE') && isPhysical) {
    defense = Math.floor(defense * 1.5);
  }

  // Marvel Scale: defender's Defense ×1.5 while statused (physical hits only)
  if (
    isPhysical &&
    defenderInput.status &&
    (effectiveDefenderAbility ?? '').toUpperCase() === 'MARVEL SCALE'
  ) {
    defense = Math.floor(defense * 1.5);
  }

  // Defender item defense boosts (gen56 dfMods; one item at a time):
  // - Eviolite: 1.5x Def/SpD while the defender can still evolve
  // - Assault Vest: 1.5x SpD on special hits
  // - Soul Dew: Latios/Latias 1.5x SpD on special hits
  const defenderItemUpper = (defenderInput.item ?? '').toUpperCase();
  if (defenderItemUpper === 'EVIOLITE' && defenderData.nfe) {
    defense = Math.floor(defense * 1.5);
  } else if (defenderItemUpper === 'ASSAULT VEST' && !isPhysical) {
    defense = Math.floor(defense * 1.5);
  } else if (
    defenderItemUpper === 'SOUL DEW' &&
    (defenderData.name === 'Latios' || defenderData.name === 'Latias') &&
    !isPhysical
  ) {
    defense = Math.floor(defense * 1.5);
  }

  // Critical hit: swap to better offensive stat / worse defensive stat
  const isCritical = attackerInput.isCritical ?? false;
  if (isCritical) {
    // Use the better of physical/special attack (simplified: just use the move's stat)
    // In Gen 5, crits don't swap stats — they just ignore Attack drops and Defense boosts
    // For simplicity, we keep the stat as-is (accurate for uncursed/unchallenged cases)
  }

  // Move power: use star move base power if star move
  let power = moveData.isStar && moveData.starBasePower
    ? moveData.starBasePower
    : moveData.basePower;

  // Facade: doubles power while burned, paralyzed or poisoned (burn drop ignored)
  const attackerStatus = attackerInput.status;
  if (
    moveData.name === 'Facade' &&
    (attackerStatus === 'brn' || attackerStatus === 'par' || attackerStatus === 'psn' || attackerStatus === 'tox')
  ) {
    power *= 2;
  }

  // Calculate STAB and the effective move type.
  // Hidden Power (PokeMMO): fixed 60 BP, type freely chosen, no IV link.
  const isHiddenPower = moveData.name === 'Hidden Power';
  const moveType: TypeName =
    isHiddenPower &&
    moveInput.hiddenPowerType &&
    moveInput.hiddenPowerType !== 'NORMAL'
      ? moveInput.hiddenPowerType
      : moveData.type;
  const attackerTypes = [attackerData.types[0], attackerData.types[1]].filter(Boolean) as string[];
  const isSTAB = attackerTypes.includes(moveType);

  // Build modifier context
  const modifierCtx: ModifierContext = {
    attackerType1: attackerData.types[0],
    attackerType2: attackerData.types[1],
    moveType,
    defenderTypes: defenderData.types as any,
    weather: field.weather,
    terrain: field.terrain,
    isSTAB,
    isCritical,
    basePower: power,
    attackerItem: attackerInput.item,
    attackerAbility: attackerInput.ability,
    attackerStatus: attackerInput.status,
    attackerCurrentHp,
    attackerMaxHp: attackerHp,
    defenderItem: defenderInput.item,
    defenderAbility: effectiveDefenderAbility,
    defenderStatus: defenderInput.status,
    defenderAtFullHp: defenderCurrentHp === defenderHp,
    moveName: moveData.name,
    moveFlags: moveData.flags,
    hasSecondary: moveData.hasSecondary,
    isPhysical,
    isSpecial,
    defenderSide: field.defenderSide,
  };

  // Calculate combined modifier
  const modifier = calcCombinedModifier(modifierCtx);

  // If type immune, return 0s
  if (modifier === 0) {
    return {
      rolls: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      min: 0,
      max: 0,
      koPct: 0,
      defenderHp,
      defenderCurrentHp,
      attackerSpeed,
      defenderSpeed,
      fasterName,
      description: `${attackerData.name} ${moveData.name} has no effect on ${defenderData.name}!`,
    };
  }

  // Gen 5 base damage
  const baseDamage = calcBaseDamage(attackerInput.level, power, attack, defense);

  // Apply modifier to base damage (before random factor in Gen 5)
  const modifiedBase = Math.floor(baseDamage * modifier);

  // Generate all 16 random rolls
  const rolls = getRandomRolls(modifiedBase);
  const min = rolls[0];
  const max = rolls[rolls.length - 1];

  // KO% rolls against the defender's CURRENT HP (a KO from 30/110 needs less)
  const koPct = calcKoPct(rolls, defenderCurrentHp);

  // Build description
  const description = buildDescription(attackerData, defenderData, moveData, attackerInput);

  return {
    rolls,
    min,
    max,
    koPct,
    defenderHp,
    defenderCurrentHp,
    attackerSpeed,
    defenderSpeed,
    fasterName,
    description,
  };
}

// Re-export types for consumers
export type {
  PokemonInput,
  MoveInput,
  FieldState,
  DamageResult,
} from './types';
