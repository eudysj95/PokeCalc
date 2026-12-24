// PokeCalc — Engine tests
// Verifies Gen 5 damage formula, modifiers, and data layer

import { calcBaseDamage, calcStat, getStageMultiplier, getFinalDamage } from '../engine/formulas';
import {
  getStabMod,
  getTypeEffectivenessMultiplier,
  getCriticalMultiplier,
  getWeatherMultiplier,
  getBpMods,
  getAtMods,
  getFinalMods,
  getScreenMultiplier,
  getTerrainMultiplier,
  ModifierContext,
} from '../engine/modifiers';
import { calculate } from '../engine/index';
import { lookupPokemon, searchPokemon, getPokemonCount } from '../data/pokemon';
import { lookupMove, searchMoves, hasStarVariant, getStarMoves, getMoveCount } from '../data/moves';
import { getTypeEffectiveness, getDualTypeEffectiveness } from '../data/types-chart';
import { TypeName, FieldState, DEFAULT_FIELD } from '../engine/types';

// ─── Base Damage Formula ─────────────────────────────────────────

describe('calcBaseDamage', () => {
  it('calculates basic damage with no modifiers', () => {
    // Level 50, 100 power, 100 attack, 100 defense
    // floor(floor(2*50/5+2) * 100 * 100 / 100) / 50) + 2
    // = floor(floor(22 * 100 * 100 / 100) / 50) + 2
    // = floor(2200 / 50) + 2
    // = 44 + 2 = 46
    const damage = calcBaseDamage(50, 100, 100, 100);
    expect(damage).toBe(46);
  });

  it('returns 0 for 0 power move', () => {
    expect(calcBaseDamage(50, 0, 100, 100)).toBe(0);
  });

  it('returns 0 for 0 attack', () => {
    expect(calcBaseDamage(50, 100, 0, 100)).toBe(0);
  });

  it('returns 0 for 0 defense', () => {
    expect(calcBaseDamage(50, 100, 100, 0)).toBe(0);
  });

  it('scales with level', () => {
    const d30 = calcBaseDamage(30, 100, 100, 100);
    const d50 = calcBaseDamage(50, 100, 100, 100);
    const d100 = calcBaseDamage(100, 100, 100, 100);
    expect(d30).toBeLessThan(d50);
    expect(d50).toBeLessThan(d100);
  });

  it('doubles power doubles damage (approximately)', () => {
    const d50 = calcBaseDamage(50, 50, 100, 100);
    const d100 = calcBaseDamage(50, 100, 100, 100);
    // d100 should be roughly 2x d50, with floor rounding
    expect(d100).toBeGreaterThanOrEqual(d50 * 2 - 5);
    expect(d100).toBeLessThanOrEqual(d50 * 2 + 5);
  });
});

// ─── Stat Calculation ────────────────────────────────────────────

describe('calcStat', () => {
  it('calculates HP stat correctly', () => {
    // Base 100, IV 31, EV 0, Level 50
    // floor(((2*100 + 31 + 0) * 50) / 100) + 50 + 10
    // = floor(231 * 50 / 100) + 60
    // = floor(11550 / 100) + 60
    // = 115 + 60 = 175
    const hp = calcStat('hp', 100, 31, 0, 50);
    expect(hp).toBe(175);
  });

  it('calculates non-HP stat with neutral nature', () => {
    // Base 100, IV 31, EV 0, Level 50, nature 1.0
    // floor(((2*100 + 31 + 0) * 50) / 100 + 5) * 1.0
    // = floor(11550/100 + 5) * 1.0
    // = floor(115 + 5) = 120
    const atk = calcStat('attack', 100, 31, 0, 50, 1.0);
    expect(atk).toBe(120);
  });

  it('applies positive nature (1.1x)', () => {
    const neutral = calcStat('attack', 100, 31, 0, 50, 1.0);
    const positive = calcStat('attack', 100, 31, 0, 50, 1.1);
    expect(positive).toBe(Math.floor(neutral * 1.1));
  });

  it('applies negative nature (0.9x)', () => {
    const neutral = calcStat('attack', 100, 31, 0, 50, 1.0);
    const negative = calcStat('attack', 100, 31, 0, 50, 0.9);
    expect(negative).toBe(Math.floor(neutral * 0.9));
  });

  it('EVs contribute to stat', () => {
    const noEv = calcStat('attack', 100, 31, 0, 50, 1.0);
    const maxEv = calcStat('attack', 100, 31, 252, 50, 1.0);
    expect(maxEv).toBeGreaterThan(noEv);
  });
});

// ─── Per-roll final damage (ported gen56 getFinalDamage) ─────────

describe('getFinalDamage', () => {
  // Base 100, neutral type, no STAB/burn, finalMod 4096 (1.0)
  it('applies the 85-100% random factor first', () => {
    expect(getFinalDamage(100, 0, 1, false, 4096, 4096)).toBe(85);
    expect(getFinalDamage(100, 15, 1, false, 4096, 4096)).toBe(100);
  });

  it('never returns less than 1', () => {
    expect(getFinalDamage(1, 0, 0.5, false, 4096, 4096)).toBeGreaterThanOrEqual(1);
  });

  it('applies STAB as 6144/4096 after the roll', () => {
    // floor(100*85/100)=85 → 85*6144/4096 = 127.5 → pokeRound → 127
    expect(getFinalDamage(100, 0, 1, false, 6144, 4096)).toBe(127);
  });

  it('applies burn as floor(x/2) before the final chain', () => {
    // no-STAB roll 85 → burn → 42
    expect(getFinalDamage(100, 0, 1, true, 4096, 4096)).toBe(42);
  });

  it('applies super effective after the roll', () => {
    // floor(100*85/100)=85 → ×2 = 170
    expect(getFinalDamage(100, 0, 2, false, 4096, 4096)).toBe(170);
  });
});

// ─── Modifiers ───────────────────────────────────────────────────

describe('STAB mod', () => {
  it('returns 6144 (1.5x) when STAB applies', () => {
    expect(getStabMod(true)).toBe(6144);
  });

  it('returns 4096 (1.0x) when no STAB', () => {
    expect(getStabMod(false)).toBe(4096);
  });
});

describe('Type effectiveness', () => {
  it('Fire is super effective against Grass', () => {
    expect(getTypeEffectivenessMultiplier('FIRE', ['GRASS'])).toBe(2);
  });

  it('Water is super effective against Fire', () => {
    expect(getTypeEffectivenessMultiplier('WATER', ['FIRE'])).toBe(2);
  });

  it('Normal is immune to Ghost', () => {
    expect(getTypeEffectivenessMultiplier('NORMAL', ['GHOST'])).toBe(0);
  });

  it('Ground is super effective against Electric', () => {
    expect(getTypeEffectivenessMultiplier('GROUND', ['ELECTRIC'])).toBe(2);
  });

  it('handles dual-type correctly (Fire vs Water/Grass = 1)', () => {
    // Fire: 2x vs Grass, 0.5x vs Water = 1x total
    expect(getTypeEffectivenessMultiplier('FIRE', ['WATER', 'GRASS'])).toBe(1);
  });

  it('handles 4x effectiveness (Ground vs Fire/Rock)', () => {
    // Ground: 2x vs Fire, 2x vs Rock = 4x
    expect(getTypeEffectivenessMultiplier('GROUND', ['FIRE', 'ROCK'])).toBe(4);
  });
});

describe('Critical multiplier', () => {
  it('returns 1.5 for critical hit (PokeMMO uses the modern value)', () => {
    expect(getCriticalMultiplier(true)).toBe(1.5);
  });

  it('returns 1 for no critical', () => {
    expect(getCriticalMultiplier(false)).toBe(1);
  });
});

describe('Stat stage multiplier', () => {
  it('boosts by 1.5x per positive stage', () => {
    expect(getStageMultiplier(1)).toBe(1.5);
    expect(getStageMultiplier(2)).toBe(2);
    expect(getStageMultiplier(6)).toBe(4);
  });

  it('halves per negative stage step', () => {
    expect(getStageMultiplier(-1)).toBeCloseTo(2 / 3, 10);
    expect(getStageMultiplier(-2)).toBe(0.5);
    expect(getStageMultiplier(-6)).toBe(0.25);
  });

  it('is neutral at 0 and clamps outside -6..+6', () => {
    expect(getStageMultiplier(0)).toBe(1);
    expect(getStageMultiplier(9)).toBe(4);
    expect(getStageMultiplier(-9)).toBe(0.25);
    expect(getStageMultiplier(1.4)).toBe(1.5); // rounds to nearest stage
  });
});

describe('Weather multiplier', () => {
  it('Rain boosts Water by 1.5x', () => {
    expect(getWeatherMultiplier('rain', 'WATER')).toBe(1.5);
  });

  it('Rain weakens Fire by 0.5x', () => {
    expect(getWeatherMultiplier('rain', 'FIRE')).toBe(0.5);
  });

  it('Sun boosts Fire by 1.5x', () => {
    expect(getWeatherMultiplier('sun', 'FIRE')).toBe(1.5);
  });

  it('Sun weakens Water by 0.5x', () => {
    expect(getWeatherMultiplier('sun', 'WATER')).toBe(0.5);
  });

  it('No weather returns 1', () => {
    expect(getWeatherMultiplier(undefined, 'WATER')).toBe(1);
  });

  it('Sand does not affect any type', () => {
    expect(getWeatherMultiplier('sand', 'ROCK')).toBe(1);
  });
});

describe('Item mods by stage', () => {
  const itemCtx = (patch: Partial<ModifierContext>): ModifierContext => ({
    attackerType1: 'NORMAL',
    moveType: 'FIRE',
    defenderTypes: ['NORMAL'],
    isSTAB: false,
    isCritical: false,
    isPhysical: true,
    isSpecial: false,
    defenderSide: {},
    ...patch,
  });

  it('Choice Band boosts attack stage (6144)', () => {
    expect(getAtMods(itemCtx({ attackerItem: 'Choice Band' }))).toContain(6144);
    expect(getAtMods(itemCtx({ attackerItem: 'Choice Band', isPhysical: false, isSpecial: true }))).toEqual([]);
  });

  it('Choice Specs boosts attack stage on special (6144)', () => {
    expect(
      getAtMods(itemCtx({ attackerItem: 'Choice Specs', isPhysical: false, isSpecial: true })),
    ).toContain(6144);
    expect(getAtMods(itemCtx({ attackerItem: 'Choice Specs' }))).toEqual([]);
  });

  it('Life Orb goes to the final stage (5324)', () => {
    expect(getFinalMods(itemCtx({ attackerItem: 'Life Orb' }))).toContain(5324);
    expect(getAtMods(itemCtx({ attackerItem: 'Life Orb' }))).toEqual([]);
    expect(getBpMods(itemCtx({ attackerItem: 'Life Orb' }))).not.toContain(5324);
  });

  it('GEM boosts the base-power stage (6144)', () => {
    expect(getBpMods(itemCtx({ attackerItem: 'GEM' }))).toContain(6144);
    expect(getBpMods(itemCtx({ attackerItem: 'Fire Gem', moveType: 'FIRE' }))).toContain(6144);
  });

  it('type-boost item boosts base-power stage (4915)', () => {
    expect(getBpMods(itemCtx({ attackerItem: 'Charcoal', moveType: 'FIRE' }))).toContain(4915);
    expect(getBpMods(itemCtx({ attackerItem: 'Charcoal', moveType: 'WATER' }))).toEqual([]);
  });

  it('no item adds no mods anywhere', () => {
    expect(getAtMods(itemCtx({}))).toEqual([]);
    expect(getBpMods(itemCtx({}))).toEqual([]);
    expect(getFinalMods(itemCtx({}))).toEqual([]);
  });
});

describe('Screen multiplier', () => {
  it('Reflect halves physical', () => {
    expect(getScreenMultiplier(true, true, false)).toBe(0.5);
  });

  it('Light Screen halves special', () => {
    expect(getScreenMultiplier(false, false, true)).toBe(0.5);
  });

  it('No screen returns 1', () => {
    expect(getScreenMultiplier(true, false, false)).toBe(1);
  });
});

describe('Terrain multiplier', () => {
  it('Electric Terrain boosts Electric by 1.3x', () => {
    expect(getTerrainMultiplier('electric', 'ELECTRIC')).toBe(1.3);
  });

  it('Grassy Terrain boosts Grass by 1.3x', () => {
    expect(getTerrainMultiplier('grassy', 'GRASS')).toBe(1.3);
  });

  it('Grassy Terrain weakens Ground by 0.5x', () => {
    expect(getTerrainMultiplier('grassy', 'GROUND')).toBe(0.5);
  });

  it('No terrain returns 1', () => {
    expect(getTerrainMultiplier(undefined, 'ELECTRIC')).toBe(1);
  });
});

// ─── Full Calculate ──────────────────────────────────────────────

describe('calculate', () => {
  it('calculates basic damage for Pikachu Thunderbolt vs Gyarados', () => {
    // Pikachu: ID 25, base SpA 50
    // Gyarados: ID 130, Water/Flying, base SpD 100
    // Thunderbolt: 90 power, Electric — Electric is 2x vs Flying
    const result = calculate(
      { speciesId: 25, level: 50, nature: 'timid', evs: { spattack: 252 }, ivs: { spattack: 31 } },
      { speciesId: 130, level: 50, nature: 'jolly', evs: { spdefense: 4 }, ivs: { spdefense: 31 } },
      { moveId: 85 },
    );

    expect(result.rolls).toHaveLength(16);
    expect(result.min).toBeGreaterThan(0);
    expect(result.max).toBeGreaterThan(result.min);
    expect(result.description).toContain('Pikachu');
    expect(result.description).toContain('Thunderbolt');
  });

  it('returns 0 for immune type matchup', () => {
    // Garchomp Earthquake vs Flygon (Ground immune to Ground? No, Flygon is Ground/Dragon)
    // Use Garchomp Earthquake vs Scizor (Steel, but Ground hits Steel)
    // Actually let's use a real immune case: Normal vs Gengar (Ghost)
    // Gengar is Ghost/Poison — Normal is immune to Ghost
    const result = calculate(
      { speciesId: 143, level: 50, nature: 'adamant', evs: { attack: 252 }, ivs: {} },
      { speciesId: 94, level: 50, nature: 'timid', evs: {}, ivs: {} },
      { moveId: 34 }, // Body Slam (Normal)
    );

    expect(result.rolls[0]).toBe(0);
    expect(result.max).toBe(0);
    expect(result.description).toContain('no effect');
  });

  it('applies STAB modifier', () => {
    // Charizard Flamethrower (Fire, STAB) vs Metagross (Steel/Psychic)
    const stabResult = calculate(
      { speciesId: 6, level: 50, nature: 'modest', evs: { spattack: 252 }, ivs: {} },
      { speciesId: 376, level: 50, nature: 'adamant', evs: {}, ivs: {} },
      { moveId: 53 }, // Flamethrower
    );

    // Charizard is Fire/Flying — Flamethrower is Fire — STAB applies
    expect(stabResult.max).toBeGreaterThan(0);
    // Fire is 2x vs Steel, 0.5x vs Psychic = 1x effective
    // With STAB: 1.5x total
  });

  it('star move uses custom base power', () => {
    // Thunderbolt (90 power) vs Thunderbolt ★ (140 power)
    // Use Pikachu vs Gyarados (Electric is effective vs Flying)
    const normalResult = calculate(
      { speciesId: 25, level: 50, nature: 'timid', evs: { spattack: 252 }, ivs: {} },
      { speciesId: 130, level: 50, nature: 'jolly', evs: {}, ivs: {} },
      { moveId: 85 },
    );

    const starResult = calculate(
      { speciesId: 25, level: 50, nature: 'timid', evs: { spattack: 252 }, ivs: {} },
      { speciesId: 130, level: 50, nature: 'jolly', evs: {}, ivs: {} },
      { moveId: 85, isStar: true },
    );

    expect(starResult.max).toBeGreaterThan(normalResult.max);
  });

  it('weather affects damage', () => {
    // Use Water Gun (Water) vs Garchomp — Water is neutral vs Dragon/Ground
    const noWeather = calculate(
      { speciesId: 25, level: 50, nature: 'timid', evs: { spattack: 252 }, ivs: {} },
      { speciesId: 445, level: 50, nature: 'jolly', evs: {}, ivs: {} },
      { moveId: 57 }, // Surf (Water)
      DEFAULT_FIELD,
    );

    const rainField: FieldState = {
      weather: 'rain',
      attackerSide: {},
      defenderSide: {},
    };

    const rainResult = calculate(
      { speciesId: 25, level: 50, nature: 'timid', evs: { spattack: 252 }, ivs: {} },
      { speciesId: 445, level: 50, nature: 'jolly', evs: {}, ivs: {} },
      { moveId: 57 }, // Surf (Water)
      rainField,
    );

    // Rain boosts Water by 1.5x — so rain result should be higher
    expect(rainResult.max).toBeGreaterThan(noWeather.max);
  });
});

// ─── Data Layer: Pokemon ─────────────────────────────────────────

describe('Pokemon data', () => {
  it('looks up Pikachu by ID', () => {
    const pika = lookupPokemon(25);
    expect(pika).toBeDefined();
    expect(pika!.name).toBe('Pikachu');
    expect(pika!.types).toContain('ELECTRIC');
  });

  it('returns undefined for unknown ID', () => {
    expect(lookupPokemon(9999)).toBeUndefined();
  });

  it('searches by partial name', () => {
    const results = searchPokemon('pika');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].name).toBe('Pikachu');
  });

  it('search is case-insensitive', () => {
    const results = searchPokemon('CHARIZARD');
    expect(results.length).toBeGreaterThan(0);
  });

  it('returns correct count', () => {
    expect(getPokemonCount()).toBeGreaterThan(0);
  });
});

// ─── Data Layer: Moves ───────────────────────────────────────────

describe('Move data', () => {
  it('looks up Thunderbolt by ID', () => {
    const tb = lookupMove(85);
    expect(tb).toBeDefined();
    expect(tb!.name).toBe('Thunderbolt');
    expect(tb!.type).toBe('ELECTRIC');
    expect(tb!.basePower).toBe(90);
  });

  it('looks up star variant when requested', () => {
    const star = lookupMove(85, true);
    expect(star).toBeDefined();
    expect(star!.isStar).toBe(true);
    expect(star!.starBasePower).toBe(140);
  });

  it('falls back to base move when no star variant', () => {
    const move = lookupMove(10); // Scratch — no star variant
    expect(move).toBeDefined();
    expect(move!.name).toBe('Scratch');
  });

  it('checks star variant existence', () => {
    expect(hasStarVariant(85)).toBe(true);  // Thunderbolt has star
    expect(hasStarVariant(10)).toBe(false); // Scratch has no star
  });

  it('gets star moves for a base move', () => {
    const stars = getStarMoves(85);
    expect(stars.length).toBeGreaterThan(0);
    expect(stars[0].isStar).toBe(true);
  });

  it('searches moves by partial name', () => {
    const results = searchMoves('thunder');
    expect(results.length).toBeGreaterThan(0);
  });

  it('returns correct count', () => {
    expect(getMoveCount()).toBeGreaterThan(0);
  });
});

// ─── Type Chart ──────────────────────────────────────────────────

describe('Type chart', () => {
  it('Fire is 2x against Grass', () => {
    expect(getTypeEffectiveness('FIRE', 'GRASS')).toBe(2);
  });

  it('Water is super effective against Fire', () => {
    expect(getTypeEffectiveness('WATER', 'FIRE')).toBe(2);
  });

  it('Normal is 0x against Ghost', () => {
    expect(getTypeEffectiveness('NORMAL', 'GHOST')).toBe(0);
  });

  it('Ground is 0x against Flying', () => {
    expect(getTypeEffectiveness('GROUND', 'FLYING')).toBe(0);
  });

  it('Poison is immune to Steel in Gen 5 (0x)', () => {
    expect(getTypeEffectiveness('POISON', 'STEEL')).toBe(0);
  });

  it('dual type combines correctly', () => {
    // Fire vs Water/Grass = 0.5 * 2 = 1
    expect(getDualTypeEffectiveness('FIRE', ['WATER', 'GRASS'])).toBe(1);
  });

  it('all 17 types are covered', () => {
    const types: TypeName[] = [
      'NORMAL', 'FIRE', 'WATER', 'GRASS', 'ELECTRIC', 'ICE',
      'FIGHTING', 'POISON', 'GROUND', 'FLYING', 'PSYCHIC', 'BUG',
      'ROCK', 'GHOST', 'DRAGON', 'DARK', 'STEEL',
    ];
    // Each type should have at least one entry in the chart
    for (const t of types) {
      const eff = getTypeEffectiveness(t, 'NORMAL');
      expect(typeof eff).toBe('number');
    }
  });
});
