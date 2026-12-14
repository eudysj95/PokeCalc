// PokeCalc — Hidden Power (PokeMMO rules)
// Verified against mmoshowdown-damage-calc:
// - POKEMMO_PATCH fixes all Hidden Power variants at 60 BP
// - shared_controls.js skips the IV rewrite for gen 5: the type is chosen
//   freely and is NOT tied to IVs

import { calculate } from '../engine/index';
import { lookupMove } from '../data/moves';
import { PokemonInput, DEFAULT_FIELD } from '../engine/types';

const pikachuSpa: PokemonInput = {
  speciesId: 25, // Pikachu (Electric — no STAB on Fire/Ice)
  level: 50,
  nature: 'timid',
  evs: { spattack: 252 },
  ivs: { spattack: 31 },
};

const glaceonSpa: PokemonInput = {
  speciesId: 471, // Glaceon (Ice — STAB on Ice)
  level: 50,
  nature: 'modest',
  evs: { spattack: 252 },
  ivs: { spattack: 31 },
};

const blisseyDef: PokemonInput = {
  speciesId: 242,
  level: 50,
  nature: 'bold',
  evs: { spdefense: 252 },
  ivs: { spdefense: 31 },
};

const garchompDef: PokemonInput = {
  speciesId: 445, // Dragon/Ground — Ice is 4x
  level: 50,
  nature: 'jolly',
  evs: {},
  ivs: {},
};

const gengarDef: PokemonInput = {
  speciesId: 94, // Ghost/Poison — Normal is immune
  level: 50,
  nature: 'timid',
  evs: {},
  ivs: {},
};

describe('Hidden Power data', () => {
  it('is fixed at 60 BP (POKEMMO_PATCH)', () => {
    expect(lookupMove(237)!.basePower).toBe(60);
    expect(lookupMove(237)!.name).toBe('Hidden Power');
  });
});

describe('Hidden Power chosen type', () => {
  it('uses the chosen type for effectiveness', () => {
    const normal = calculate(pikachuSpa, garchompDef, { moveId: 237 }, DEFAULT_FIELD);
    const ice = calculate(
      pikachuSpa,
      garchompDef,
      { moveId: 237, hiddenPowerType: 'ICE' },
      DEFAULT_FIELD,
    );

    // Normal vs Dragon/Ground = 1x; Ice = 2x * 2x = 4x
    expect(normal.max).toBeGreaterThan(0);
    expect(ice.max).toBeGreaterThan(normal.max * 3);
  });

  it('applies STAB for the chosen type', () => {
    // Glaceon: Ice STAB 1.5x; Fire is neutral vs Blissey with no STAB
    const ice = calculate(
      glaceonSpa,
      blisseyDef,
      { moveId: 237, hiddenPowerType: 'ICE' },
      DEFAULT_FIELD,
    );
    const fire = calculate(
      glaceonSpa,
      blisseyDef,
      { moveId: 237, hiddenPowerType: 'FIRE' },
      DEFAULT_FIELD,
    );

    expect(Math.abs(ice.max - fire.max * 1.5)).toBeLessThanOrEqual(4);
  });

  it('falls back to Normal without a chosen type (immune vs Ghost)', () => {
    const noType = calculate(pikachuSpa, gengarDef, { moveId: 237 }, DEFAULT_FIELD);
    expect(noType.max).toBe(0);

    const dark = calculate(
      pikachuSpa,
      gengarDef,
      { moveId: 237, hiddenPowerType: 'DARK' },
      DEFAULT_FIELD,
    );
    expect(dark.max).toBeGreaterThan(0);
  });

  it('keeps 60 BP for every type (same damage on neutral matchups)', () => {
    // Fire and Ice are both 1x vs Blissey and Pikachu has neither STAB
    const fire = calculate(
      pikachuSpa,
      blisseyDef,
      { moveId: 237, hiddenPowerType: 'FIRE' },
      DEFAULT_FIELD,
    );
    const ice = calculate(
      pikachuSpa,
      blisseyDef,
      { moveId: 237, hiddenPowerType: 'ICE' },
      DEFAULT_FIELD,
    );

    expect(fire.max).toBe(ice.max);
  });
});
