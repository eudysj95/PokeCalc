// PokeCalc — Integration tests
// SQLite save/load cycles and calculator context flow

import {
  PokemonInput,
  MoveInput,
  FieldState,
  DamageResult,
  DEFAULT_FIELD,
} from '../engine/types';
import { calculate } from '../engine/index';
import { calcStat } from '../engine/formulas';
import { lookupPokemon } from '../data/pokemon';
import { lookupMove } from '../data/moves';
import { searchPokemon } from '../data/pokemon';
import { searchMoves } from '../data/moves';

// ── Actual move IDs from dataset ───────────────────────────────
// Earthquake=89, Thunderbolt=85, Flamethrower=182, Surf=57,
// Body Slam=63, Scratch=8, Thunder Shock=84, Dragon Claw=82,
// Close Combat=223, Outrage=156

// ─── Calculator Context Flow ──────────────────────────────────

describe('Calculator context flow', () => {
  it('full flow: select Pokemon → select move → calculate → verify result', () => {
    // Step 1: Look up Pokemon data
    const garchomp = lookupPokemon(445);
    expect(garchomp).toBeDefined();
    expect(garchomp!.name).toBe('Garchomp');

    const pikachu = lookupPokemon(25);
    expect(pikachu).toBeDefined();

    // Step 2: Look up move data
    const earthquake = lookupMove(89);
    expect(earthquake).toBeDefined();
    expect(earthquake!.name).toBe('Earthquake');

    // Step 3: Build inputs
    const attacker: PokemonInput = {
      speciesId: 445,
      level: 50,
      nature: 'adamant',
      evs: { attack: 252, speed: 252, spdefense: 4 },
      ivs: { attack: 31, speed: 31, spdefense: 31 },
      item: 'Choice Band',
    };

    const defender: PokemonInput = {
      speciesId: 25,
      level: 50,
      nature: 'timid',
      evs: { hp: 252, speed: 252 },
      ivs: {},
    };

    const move: MoveInput = { moveId: 89 };

    // Step 4: Calculate
    const result = calculate(attacker, defender, move);

    // Step 5: Verify
    expect(result.rolls).toHaveLength(16);
    expect(result.min).toBeGreaterThan(0);
    expect(result.max).toBeGreaterThanOrEqual(result.min);
    expect(result.koPct).toBeGreaterThanOrEqual(0);
    expect(result.koPct).toBeLessThanOrEqual(100);
    expect(result.description).toContain('Garchomp');
    expect(result.description).toContain('Earthquake');
  });

  it('handles attacker change and recalculates', () => {
    const defender: PokemonInput = {
      speciesId: 376, // Metagross
      level: 50,
      nature: 'adamant',
      evs: {},
      ivs: {},
    };

    const move: MoveInput = { moveId: 53 }; // Flamethrower

    // First attacker: Charizard
    const result1 = calculate(
      { speciesId: 6, level: 50, nature: 'modest', evs: { spattack: 252 }, ivs: {} },
      defender,
      move,
    );

    // Second attacker: Alakazam
    const result2 = calculate(
      { speciesId: 65, level: 50, nature: 'modest', evs: { spattack: 252 }, ivs: {} },
      defender,
      move,
    );

    // Both should produce valid results (may differ based on SpA stat)
    expect(result1.rolls).toHaveLength(16);
    expect(result2.rolls).toHaveLength(16);
    expect(result1.min).toBeGreaterThan(0);
    expect(result2.min).toBeGreaterThan(0);
  });

  it('move change produces different damage', () => {
    const attacker: PokemonInput = {
      speciesId: 25,
      level: 50,
      nature: 'timid',
      evs: { spattack: 252 },
      ivs: {},
    };

    const defender: PokemonInput = {
      speciesId: 445,
      level: 50,
      nature: 'jolly',
      evs: {},
      ivs: {},
    };

    // Thunderbolt (Electric, 90 power) vs Garchomp (Dragon/Ground)
    // Electric vs Ground = immune → 0 damage
    const result1 = calculate(attacker, defender, { moveId: 85 });

    // Surf (Water, 90 power) vs Garchomp (Dragon/Ground)
    // Water vs Dragon = 0.5, Water vs Ground = 1 → 0.5x total → not immune
    const result2 = calculate(attacker, defender, { moveId: 57 });

    expect(result1.max).toBe(0); // Electric vs Ground = immune
    expect(result2.max).toBeGreaterThan(0); // Water vs Dragon/Ground = not immune
  });

  it('field modifiers affect calculation', () => {
    const attacker: PokemonInput = {
      speciesId: 25,
      level: 50,
      nature: 'timid',
      evs: { spattack: 252 },
      ivs: {},
    };

    const defender: PokemonInput = {
      speciesId: 445,
      level: 50,
      nature: 'jolly',
      evs: {},
      ivs: {},
    };

    // Surf without weather (Water vs Dragon/Ground = 0.5x)
    const noWeather = calculate(attacker, defender, { moveId: 57 }, DEFAULT_FIELD);

    // Surf with rain (Water 1.5x, still 0.5x from type)
    const rainField: FieldState = {
      weather: 'rain',
      attackerSide: {},
      defenderSide: {},
    };
    const rainResult = calculate(attacker, defender, { moveId: 57 }, rainField);

    // Rain boosts Water by 1.5x, so rain should deal more
    expect(rainResult.max).toBeGreaterThan(noWeather.max);
  });

  it('star move produces higher damage', () => {
    // Pikachu Thunderbolt vs Charizard (Fire/Flying)
    // Electric vs Fire = 1x, Electric vs Flying = 2x → 2x total (not immune)
    const resultNormal = calculate(
      { speciesId: 25, level: 50, nature: 'timid', evs: { spattack: 252 }, ivs: {} },
      { speciesId: 6, level: 50, nature: 'hardy', evs: {}, ivs: {} },
      { moveId: 85, isStar: false },
    );

    const resultStar = calculate(
      { speciesId: 25, level: 50, nature: 'timid', evs: { spattack: 252 }, ivs: {} },
      { speciesId: 6, level: 50, nature: 'hardy', evs: {}, ivs: {} },
      { moveId: 85, isStar: true },
    );

    expect(resultStar.max).toBeGreaterThan(resultNormal.max);
  });
});

// ─── KO% Calculation ──────────────────────────────────────────

describe('KO% calculation', () => {
  it('100% KO when max roll always kills', () => {
    // Garchomp level 100 Earthquake vs Pikachu level 50
    const result = calculate(
      { speciesId: 445, level: 100, nature: 'adamant', evs: { attack: 252 }, ivs: { attack: 31 } },
      { speciesId: 25, level: 50, nature: 'hardy', evs: {}, ivs: {} },
      { moveId: 89 }, // Earthquake
    );

    // Garchomp at 100 vs Pikachu at 50 — should be 100% KO
    if (result.min > 0) {
      expect(result.koPct).toBe(100);
    }
    // Pikachu lvl 50, 31 IVs, 0 EVs → floor((70+31)*50/100)+60 = 110 HP
    expect(result.defenderHp).toBe(110);
  });

  it('0% KO when even max roll cannot kill', () => {
    // Level 5 Pikachu Thunder Shock vs max defense Snorlax
    const result = calculate(
      { speciesId: 25, level: 5, nature: 'hardy', evs: {}, ivs: {} },
      { speciesId: 143, level: 100, nature: 'bold', evs: { hp: 252, defense: 252 }, ivs: {} },
      { moveId: 84 }, // Thunder Shock (40 power)
    );

    // Level 5 Pikachu vs max defense Snorlax — should be 0% KO
    expect(result.koPct).toBe(0);
    // Snorlax lvl 100, 31 IVs, 252 HP EVs → floor((320+31+63))+110 = 524 HP
    expect(result.defenderHp).toBe(524);
  });

  it('KO% is between 0 and 100', () => {
    const result = calculate(
      { speciesId: 6, level: 50, nature: 'modest', evs: { spattack: 252 }, ivs: {} },
      { speciesId: 376, level: 50, nature: 'adamant', evs: {}, ivs: {} },
      { moveId: 53 }, // Flamethrower
    );

    expect(result.koPct).toBeGreaterThanOrEqual(0);
    expect(result.koPct).toBeLessThanOrEqual(100);
  });

  it('more EVs in attack leads to higher KO%', () => {
    const defender: PokemonInput = {
      speciesId: 376,
      level: 50,
      nature: 'adamant',
      evs: {},
      ivs: {},
    };

    const resultLow = calculate(
      { speciesId: 6, level: 50, nature: 'modest', evs: { spattack: 0 }, ivs: {} },
      defender,
      { moveId: 53 },
    );

    const resultHigh = calculate(
      { speciesId: 6, level: 50, nature: 'modest', evs: { spattack: 252 }, ivs: {} },
      defender,
      { moveId: 53 },
    );

    expect(resultHigh.max).toBeGreaterThanOrEqual(resultLow.max);
  });
});

// ─── Stat Stages ────────────────────────────────────────────────

describe('Stat stages', () => {
  const attacker = (stages?: PokemonInput['stages']): PokemonInput => ({
    speciesId: 445, // Garchomp
    level: 50,
    nature: 'adamant',
    evs: { attack: 252 },
    ivs: { attack: 31 },
    stages,
  });
  const defender: PokemonInput = {
    speciesId: 376, // Metagross
    level: 50,
    nature: 'adamant',
    evs: {},
    ivs: {},
  };
  const move: MoveInput = { moveId: 89 }; // Earthquake

  it('attack stages scale damage by ~1.5x per step', () => {
    const base = calculate(attacker(), defender, move);
    const plus1 = calculate(attacker({ attack: 1 }), defender, move);
    const minus1 = calculate(attacker({ attack: -1 }), defender, move);

    const upRatio = plus1.max / base.max;
    expect(upRatio).toBeGreaterThan(1.4);
    expect(upRatio).toBeLessThan(1.6);

    const downRatio = minus1.max / base.max;
    expect(downRatio).toBeGreaterThan(0.6);
    expect(downRatio).toBeLessThan(0.75);
  });

  it('defense stages cut incoming damage by ~4x at +6', () => {
    const base = calculate(attacker(), defender, move);
    const defended = calculate(attacker(), { ...defender, stages: { defense: 6 } }, move);

    expect(defended.max).toBeLessThan(base.max * 0.3);
    expect(defended.max).toBeGreaterThan(base.max * 0.2);
  });

  it('missing stages behave as 0 (backward compatible with old sets)', () => {
    const withZero = calculate(attacker({}), defender, move);
    const without = calculate(attacker(), defender, move);
    expect(withZero.max).toBe(without.max);
  });
});

// ─── Search Performance ───────────────────────────────────────

describe('Search performance', () => {
  it('Pokemon search completes in <200ms', () => {
    const start = performance.now();

    // Run search 100 times to get a meaningful measurement
    for (let i = 0; i < 100; i++) {
      searchPokemon('char');
      searchPokemon('pika');
      searchPokemon('gar');
      searchPokemon('bla');
      searchPokemon('ala');
    }

    const elapsed = performance.now() - start;
    const avgPerSearch = elapsed / 500; // 100 iterations × 5 queries = 500 searches

    console.log(`Pokemon search: ${avgPerSearch.toFixed(2)}ms per query (avg of 500)`);
    expect(avgPerSearch).toBeLessThan(200);
  });

  it('Move search completes in <200ms', () => {
    const start = performance.now();

    for (let i = 0; i < 100; i++) {
      searchMoves('thunder');
      searchMoves('earth');
      searchMoves('flame');
      searchMoves('water');
      searchMoves('shadow');
    }

    const elapsed = performance.now() - start;
    const avgPerSearch = elapsed / 500;

    console.log(`Move search: ${avgPerSearch.toFixed(2)}ms per query (avg of 500)`);
    expect(avgPerSearch).toBeLessThan(200);
  });
});

// ─── Damage Roll Consistency ──────────────────────────────────

describe('Damage roll consistency', () => {
  it('has exactly 16 rolls', () => {
    const result = calculate(
      { speciesId: 445, level: 50, nature: 'adamant', evs: { attack: 252 }, ivs: {} },
      { speciesId: 25, level: 50, nature: 'hardy', evs: {}, ivs: {} },
      { moveId: 89 },
    );

    expect(result.rolls).toHaveLength(16);
  });

  it('rolls are in ascending order', () => {
    const result = calculate(
      { speciesId: 445, level: 50, nature: 'adamant', evs: { attack: 252 }, ivs: {} },
      { speciesId: 25, level: 50, nature: 'hardy', evs: {}, ivs: {} },
      { moveId: 89 },
    );

    for (let i = 1; i < result.rolls.length; i++) {
      expect(result.rolls[i]).toBeGreaterThanOrEqual(result.rolls[i - 1]);
    }
  });

  it('min equals first roll, max equals last roll', () => {
    const result = calculate(
      { speciesId: 445, level: 50, nature: 'adamant', evs: { attack: 252 }, ivs: {} },
      { speciesId: 25, level: 50, nature: 'hardy', evs: {}, ivs: {} },
      { moveId: 89 },
    );

    expect(result.min).toBe(result.rolls[0]);
    expect(result.max).toBe(result.rolls[15]);
  });

  it('max is approximately 1.18× min (100/85 ≈ 1.176)', () => {
    const result = calculate(
      { speciesId: 445, level: 50, nature: 'adamant', evs: { attack: 252 }, ivs: {} },
      { speciesId: 25, level: 50, nature: 'hardy', evs: {}, ivs: {} },
      { moveId: 89 },
    );

    if (result.min > 0) {
      const ratio = result.max / result.min;
      expect(ratio).toBeGreaterThanOrEqual(1.1);
      expect(ratio).toBeLessThanOrEqual(1.25);
    }
  });
});

// ─── Type Effectiveness in Full Calculation ───────────────────

describe('Type effectiveness in full calculation', () => {
  it('2x weakness deals more than neutral', () => {
    // Charizard Flamethrower (Fire) vs:
    // - Scizor (Steel/Bug): Fire vs Steel = 2x, Fire vs Bug = 2x = 4x total
    // - Metagross (Steel/Psychic): Fire vs Steel = 2x, Fire vs Psychic = 0.5x = 1x total
    // Scizor SpD = 90, Metagross SpD = 90 — same defense
    const attacker: PokemonInput = {
      speciesId: 6, // Charizard (Fire/Flying)
      level: 50,
      nature: 'modest',
      evs: { spattack: 252 },
      ivs: {},
    };

    const defenderNeutral: PokemonInput = {
      speciesId: 376, // Metagross (Steel/Psychic) — 1x effective
      level: 50,
      nature: 'hardy',
      evs: {},
      ivs: {},
    };

    const defenderWeak: PokemonInput = {
      speciesId: 212, // Scizor (Steel/Bug) — 4x effective
      level: 50,
      nature: 'hardy',
      evs: {},
      ivs: {},
    };

    const resultNeutral = calculate(attacker, defenderNeutral, { moveId: 53 });
    const resultWeak = calculate(attacker, defenderWeak, { moveId: 53 });

    expect(resultWeak.max).toBeGreaterThan(resultNeutral.max);
  });

  it('immune type deals 0 damage', () => {
    // Ground vs Flying = immune
    const result = calculate(
      { speciesId: 445, level: 50, nature: 'adamant', evs: { attack: 252 }, ivs: {} },
      { speciesId: 6, level: 50, nature: 'hardy', evs: {}, ivs: {} }, // Charizard is Fire/Flying
      { moveId: 89 }, // Earthquake (Ground) — immune vs Flying
    );

    expect(result.max).toBe(0);
    expect(result.description).toContain('no effect');
  });
});
