// PokeCalc — Public calculate() function
// Staged Gen 5 / PokeMMO pipeline, ported from smogon/damage-calc gen56.ts:
//
//   immunities → fixed damage → stats/stages → dfMods → atMods → bpMods
//   → base damage + weather + crit → per-roll (roll → STAB → type → burn
//   → finalMods) → multi-hit totals
//
// Intentional PokeMMO deviations from the Showdown reference:
// - Critical hit multiplies base damage by 1.5x (PokeMMO patch), not Gen 5's 2x.
// - Hidden Power: fixed 60 BP with a freely chosen type (no IV link).
// - Terrain offensive boosts use the modern 1.3x value (reference gen56 uses
//   1.5x for gens <= 7).
// - Facade ignores the burn damage drop (modern behavior; gen56 only does
//   this in gen 6+).
// - Sand Force uses the reference 1.3x (mmoshowdown shows 1.5x, unverified).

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
import {
  calcBaseDamage,
  calcStat,
  getNatureMultiplier,
  getStageMultiplier,
  getEffectiveSpeed,
  pokeRound,
  chainMods,
  getFinalDamage,
  getFixedDamage,
  OF16,
} from './formulas';
import {
  ModifierContext,
  getTypeEffectivenessMultiplier,
  getStabMod,
  isBurnApplied,
  isMoveImmune,
  getBpMods,
  getAtMods,
  getDfMods,
  getFinalMods,
  getCriticalMultiplier,
  getWeatherMultiplier,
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
  const natureStr = attackerInput.nature.toUpperCase().slice(0, 3);
  const itemStr = attackerInput.item ? ` ${attackerInput.item}` : '';
  const starStr = moveData.isStar ? ' ★' : '';

  return `${attackerData.name} ${moveData.name}${starStr} vs. ${defenderData.name}`;
}

/**
 * KO percentage for a fixed set of rolls: share of rolls >= current HP.
 */
function calcKoPct(rolls: number[], defenderHp: number): number {
  if (defenderHp <= 0) return 100;
  const koCount = rolls.filter((r) => r >= defenderHp).length;
  return Math.round((koCount / rolls.length) * 100);
}

interface HitWeight {
  h: number;
  p: number;
}

/**
 * Hit-count distribution for a multi-hit move (PS sim/battle-actions.ts):
 * - [2, 5] on gen 5+: 35% / 35% / 15% / 15%
 * - Loaded Dice re-weights 2-3 rolls into 4-5 → 50% / 50%
 * - Skill Link: always the maximum
 * - other [min, max]: uniform
 * - fixed count n: always n
 */
function hitCountDistribution(
  multihit: number | [number, number],
  attackerItem: string | undefined,
  attackerAbility: string | undefined,
): { hits: [number, number]; weights: HitWeight[] } {
  if (typeof multihit === 'number') {
    return { hits: [multihit, multihit], weights: [{ h: multihit, p: 1 }] };
  }
  const [min, max] = multihit;
  if ((attackerAbility ?? '').toUpperCase() === 'SKILL LINK') {
    return { hits: [max, max], weights: [{ h: max, p: 1 }] };
  }
  if (min === 2 && max === 5) {
    if ((attackerItem ?? '').toUpperCase() === 'LOADED DICE') {
      // rolls of 2 or 3 become 4 or 5 (PS: 5 - random(2))
      return { hits: [4, 5], weights: [{ h: 4, p: 0.5 }, { h: 5, p: 0.5 }] };
    }
    return {
      hits: [2, 5],
      weights: [
        { h: 2, p: 0.35 },
        { h: 3, p: 0.35 },
        { h: 4, p: 0.15 },
        { h: 5, p: 0.15 },
      ],
    };
  }
  const n = max - min + 1;
  const weights: HitWeight[] = [];
  for (let h = min; h <= max; h++) weights.push({ h, p: 1 / n });
  return { hits: [min, max], weights };
}

/**
 * P(sum of `hits` independent rolls >= hp) via exact convolution of the
 * 16 equiprobable per-hit rolls.
 */
function probSumAtLeast(rolls: number[], hits: number, hp: number): number {
  const maxRoll = rolls[rolls.length - 1];
  let counts = new Float64Array(maxRoll * hits + 1);
  for (const r of rolls) counts[r] += 1;
  for (let hit = 1; hit < hits; hit++) {
    const next = new Float64Array(maxRoll * (hit + 1) + 1);
    for (let s = 0; s < counts.length; s++) {
      const c = counts[s];
      if (c === 0) continue;
      for (const r of rolls) next[s + r] += c;
    }
    counts = next;
  }
  let ways = 0;
  for (let s = Math.max(0, Math.ceil(hp)); s < counts.length; s++) ways += counts[s];
  return ways / Math.pow(rolls.length, hits);
}

/**
 * KO chance for a multi-hit move: weight each possible hit count by its
 * probability and sum P(total >= current HP).
 */
function multiHitKoPct(perHit: number[], weights: HitWeight[], hp: number): number {
  if (hp <= 0) return 100;
  let chance = 0;
  for (const { h, p } of weights) {
    chance += p * probSumAtLeast(perHit, h, hp);
  }
  return Math.round(chance * 100);
}

/**
 * Main damage calculation function.
 * Composes the staged Gen 5 pipeline described in the file header.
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

  const isPhysical = moveData.category === 'physical';
  const isSpecial = moveData.category === 'special';
  const atkStatName: StatName = isPhysical ? 'attack' : 'spattack';
  const defStatName: StatName = isPhysical ? 'defense' : 'spdefense';

  // Move power: star move override (raw value — Facade/SolarBeam ride bpMods)
  const power = moveData.isStar && moveData.starBasePower
    ? moveData.starBasePower
    : moveData.basePower;

  // Effective move type.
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

  // Mold Breaker family ignores the defender's ability for defensive effects
  const ignoreDefenderAbility = ['MOLD BREAKER', 'TERAVOLT', 'TURBOBLAZE'].includes(
    (attackerInput.ability ?? '').toUpperCase(),
  );
  const effectiveDefenderAbility = ignoreDefenderAbility ? undefined : defenderInput.ability;

  const isCritical = attackerInput.isCritical ?? false;
  const effectiveness = getTypeEffectivenessMultiplier(
    moveType,
    defenderData.types as TypeName[],
  );

  const modifierCtx: ModifierContext = {
    attackerType1: attackerData.types[0],
    attackerType2: attackerData.types[1],
    moveType,
    defenderTypes: defenderData.types as TypeName[],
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
    attackerName: attackerData.name,
    defenderName: defenderData.name,
    defenderNfe: defenderData.nfe,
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

  const description = buildDescription(attackerData, defenderData, moveData, attackerInput);

  // Immunities short-circuit (type 0 or ability/item block) — before fixed
  // damage, exactly like gen56.
  if (effectiveness === 0 || isMoveImmune(modifierCtx, effectiveness)) {
    return {
      rolls: new Array<number>(16).fill(0),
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

  // Fixed-damage moves (Seismic Toss, Night Shade, Dragon Rage, Sonic Boom):
  // flat damage, no roll, no STAB, no modifiers.
  const fixedDamage = getFixedDamage(moveData.name, attackerInput.level);
  if (fixedDamage > 0) {
    const fixedRolls = new Array<number>(16).fill(fixedDamage);
    return {
      rolls: fixedRolls,
      min: fixedDamage,
      max: fixedDamage,
      koPct: calcKoPct(fixedRolls, defenderCurrentHp),
      defenderHp,
      defenderCurrentHp,
      attackerSpeed,
      defenderSpeed,
      fasterName,
      description,
    };
  }

  // Power 0 (status moves, Psywave): no damage — the reference returns
  // before the bp chain, whose max(1, ...) would otherwise fake a BP of 1.
  if (power === 0) {
    const zeroRolls = new Array<number>(16).fill(0);
    return {
      rolls: zeroRolls,
      min: 0,
      max: 0,
      koPct: 0,
      defenderHp,
      defenderCurrentHp,
      attackerSpeed,
      defenderSpeed,
      fasterName,
      description,
    };
  }

  // ── Stats ────────────────────────────────────────────────────────────────
  let attack = resolveStat(atkStatName, attackerData, attackerInput);
  let defense = resolveStat(defStatName, defenderData, defenderInput);

  // Combat stat stages (-6..+6) applied to the relevant stat
  attack = Math.floor(attack * getStageMultiplier(attackerInput.stages?.[atkStatName] ?? 0));
  defense = Math.floor(defense * getStageMultiplier(defenderInput.stages?.[defStatName] ?? 0));

  // Weather defense boosts applied directly to the stat (gen56 order:
  // stages → weather → dfMods chain):
  // Sandstorm: Rock SpD x1.5 on special hits; Snow: Ice Def x1.5 on physical
  if (field.weather === 'sand' && defenderData.types.includes('ROCK') && !isPhysical) {
    defense = pokeRound((defense * 3) / 2);
  }
  if (field.weather === 'snow' && defenderData.types.includes('ICE') && isPhysical) {
    defense = pokeRound((defense * 3) / 2);
  }

  // Stage: defense (Eviolite/AV/Marvel Scale/Soul Dew ...)
  defense = OF16(
    Math.max(1, pokeRound((defense * chainMods(getDfMods(modifierCtx), 410, 131072)) / 4096)),
  );

  // Stage: attack (Choice Band/Specs, Guts, starter boosts, Thick Fat ...)
  attack = OF16(
    Math.max(1, pokeRound((attack * chainMods(getAtMods(modifierCtx), 410, 131072)) / 4096)),
  );

  // Stage: base power (Technician, items, Facade, SolarBeam, terrain ...)
  const basePower = OF16(
    Math.max(1, pokeRound((power * chainMods(getBpMods(modifierCtx), 41, 2097152)) / 4096)),
  );

  // ── Base damage + weather + crit ─────────────────────────────────────────
  let baseDamage = calcBaseDamage(attackerInput.level, basePower, attack, defense);

  const weatherMult = getWeatherMultiplier(field.weather, moveType);
  if (weatherMult !== 1) baseDamage = pokeRound(baseDamage * weatherMult);

  if (isCritical) baseDamage = Math.floor(baseDamage * getCriticalMultiplier(true));

  // ── Per-roll damage (roll → STAB → type → burn → finalMods) ──────────────
  const stabMod = getStabMod(isSTAB);
  const isBurned = isBurnApplied(
    attackerInput.status,
    attackerInput.ability,
    moveData.name,
    isPhysical,
  );
  const finalMod = chainMods(getFinalMods(modifierCtx), 41, 131072);

  const perHit: number[] = [];
  for (let i = 0; i < 16; i++) {
    perHit.push(getFinalDamage(baseDamage, i, effectiveness, isBurned, stabMod, finalMod));
  }

  // ── Multi-hit totals ─────────────────────────────────────────────────────
  // For multi-hit moves min/max are TOTAL damage across the possible hit
  // counts (2-5 hits: 2×min roll … 5×max roll); rolls stay per-hit.
  let rolls = perHit;
  let min = perHit[0];
  let max = perHit[perHit.length - 1];
  let koPct = calcKoPct(perHit, defenderCurrentHp);
  let hits: [number, number] | undefined;

  if (moveData.multihit != null) {
    const dist = hitCountDistribution(moveData.multihit, attackerInput.item, attackerInput.ability);
    hits = dist.hits;
    min = dist.hits[0] * perHit[0];
    max = dist.hits[1] * perHit[perHit.length - 1];
    koPct = multiHitKoPct(perHit, dist.weights, defenderCurrentHp);
  }

  return {
    rolls,
    min,
    max,
    koPct,
    defenderHp,
    defenderCurrentHp,
    hits,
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
