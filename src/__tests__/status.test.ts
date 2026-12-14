// PokeCalc — Status condition mechanics (PokeMMO / Gen 5)
// Verified against mmoshowdown-damage-calc (calc/src/mechanics/gen56.ts):
// - Burn halves physical damage unless Guts or Facade
// - Guts: 1.5x Attack while statused (ignores burn)
// - Facade: doubles power while burned/paralyzed/poisoned (ignores burn drop)
// - Flare Boost / Toxic Boost: 1.5x under their respective status
// - Marvel Scale: defender Defense x1.5 while statused (physical hits)

import { calculate } from '../engine/index';
import { getStatusModifier } from '../engine/modifiers';
import { PokemonInput, DEFAULT_FIELD } from '../engine/types';

const garchompAtk: PokemonInput = {
  speciesId: 445, // Garchomp
  level: 50,
  nature: 'adamant',
  evs: { attack: 252 },
  ivs: { attack: 31 },
};

const charizardSpa: PokemonInput = {
  speciesId: 6, // Charizard
  level: 50,
  nature: 'modest',
  evs: { spattack: 252 },
  ivs: { spattack: 31 },
};

const metagrossDef: PokemonInput = {
  speciesId: 376, // Metagross
  level: 50,
  nature: 'adamant',
  evs: {},
  ivs: {},
};

const blisseyDef: PokemonInput = {
  speciesId: 242, // Blissey
  level: 50,
  nature: 'bold',
  evs: { defense: 252 },
  ivs: { defense: 31 },
};

describe('getStatusModifier', () => {
  it('returns 1 with no status', () => {
    expect(getStatusModifier(undefined, 'Guts', 'Tackle', true)).toBe(1);
  });

  it('burn halves physical damage', () => {
    expect(getStatusModifier('brn', undefined, 'Tackle', true)).toBe(0.5);
  });

  it('burn does not affect special damage', () => {
    expect(getStatusModifier('brn', undefined, 'Tackle', false)).toBe(1);
  });

  it('Guts ignores burn and boosts physical by 1.5x', () => {
    expect(getStatusModifier('brn', 'Guts', 'Tackle', true)).toBe(1.5);
  });

  it('Guts does not boost special moves', () => {
    expect(getStatusModifier('brn', 'Guts', 'Tackle', false)).toBe(1);
  });

  it('Facade ignores the burn drop', () => {
    expect(getStatusModifier('brn', undefined, 'Facade', true)).toBe(1);
  });

  it('Flare Boost boosts special while burned', () => {
    expect(getStatusModifier('brn', 'Flare Boost', 'Tackle', false)).toBe(1.5);
    expect(getStatusModifier(undefined, 'Flare Boost', 'Tackle', false)).toBe(1);
  });

  it('Toxic Boost boosts physical while poisoned', () => {
    expect(getStatusModifier('psn', 'Toxic Boost', 'Tackle', true)).toBe(1.5);
    expect(getStatusModifier('tox', 'Toxic Boost', 'Tackle', true)).toBe(1.5);
  });

  it('Toxic Boost does not apply to burn (burn penalty stands)', () => {
    expect(getStatusModifier('brn', 'Toxic Boost', 'Tackle', true)).toBe(0.5);
  });
});

describe('burn in calculate()', () => {
  it('halves physical damage', () => {
    const plain = calculate(garchompAtk, blisseyDef, { moveId: 89 }, DEFAULT_FIELD); // Earthquake
    const burned = calculate(
      { ...garchompAtk, status: 'brn' },
      blisseyDef,
      { moveId: 89 },
      DEFAULT_FIELD,
    );

    expect(burned.max).toBeLessThan(plain.max);
    expect(Math.abs(burned.max - plain.max / 2)).toBeLessThanOrEqual(3);
  });

  it('does not affect special damage', () => {
    const plain = calculate(charizardSpa, metagrossDef, { moveId: 53 }, DEFAULT_FIELD); // Flamethrower
    const burned = calculate(
      { ...charizardSpa, status: 'brn' },
      metagrossDef,
      { moveId: 53 },
      DEFAULT_FIELD,
    );

    expect(burned.max).toBe(plain.max);
  });
});

describe('Guts', () => {
  it('ignores burn and boosts physical damage 1.5x', () => {
    const plain = calculate(garchompAtk, blisseyDef, { moveId: 89 }, DEFAULT_FIELD);
    const gutsBurned = calculate(
      { ...garchompAtk, ability: 'Guts', status: 'brn' },
      blisseyDef,
      { moveId: 89 },
      DEFAULT_FIELD,
    );

    expect(gutsBurned.max).toBeGreaterThan(plain.max);
    expect(Math.abs(gutsBurned.max - plain.max * 1.5)).toBeLessThanOrEqual(4);
  });

  it('burn is fully ignored: Guts + burn equals Guts + poison', () => {
    const gutsBurned = calculate(
      { ...garchompAtk, ability: 'Guts', status: 'brn' },
      blisseyDef,
      { moveId: 89 },
      DEFAULT_FIELD,
    );
    const gutsPoisoned = calculate(
      { ...garchompAtk, ability: 'Guts', status: 'psn' },
      blisseyDef,
      { moveId: 89 },
      DEFAULT_FIELD,
    );

    expect(gutsBurned.max).toBe(gutsPoisoned.max);
  });
});

describe('Facade', () => {
  it('doubles power while burned (and ignores the burn drop)', () => {
    const plain = calculate(garchompAtk, blisseyDef, { moveId: 263 }, DEFAULT_FIELD); // Facade
    const burned = calculate(
      { ...garchompAtk, status: 'brn' },
      blisseyDef,
      { moveId: 263 },
      DEFAULT_FIELD,
    );

    expect(burned.max).toBeGreaterThan(plain.max * 1.9);
    expect(burned.max).toBeLessThanOrEqual(plain.max * 2.1 + 5);
  });

  it('does not boost without a status', () => {
    const plain = calculate(garchompAtk, blisseyDef, { moveId: 263 }, DEFAULT_FIELD);
    const noStatus = calculate(
      { ...garchompAtk, status: undefined },
      blisseyDef,
      { moveId: 263 },
      DEFAULT_FIELD,
    );

    expect(noStatus.max).toBe(plain.max);
  });
});

describe('Flare Boost / Toxic Boost', () => {
  it('Flare Boost boosts special damage while burned', () => {
    const plain = calculate(charizardSpa, metagrossDef, { moveId: 53 }, DEFAULT_FIELD);
    const flare = calculate(
      { ...charizardSpa, ability: 'Flare Boost', status: 'brn' },
      metagrossDef,
      { moveId: 53 },
      DEFAULT_FIELD,
    );

    expect(Math.abs(flare.max - plain.max * 1.5)).toBeLessThanOrEqual(4);
  });

  it('Toxic Boost boosts physical damage while poisoned', () => {
    const plain = calculate(garchompAtk, blisseyDef, { moveId: 89 }, DEFAULT_FIELD);
    const toxic = calculate(
      { ...garchompAtk, ability: 'Toxic Boost', status: 'psn' },
      blisseyDef,
      { moveId: 89 },
      DEFAULT_FIELD,
    );

    expect(Math.abs(toxic.max - plain.max * 1.5)).toBeLessThanOrEqual(4);
  });
});

describe('Marvel Scale', () => {
  it("boosts defender's Defense 1.5x while statused (physical hits)", () => {
    const plain = calculate(garchompAtk, blisseyDef, { moveId: 89 }, DEFAULT_FIELD);
    const marvel = calculate(
      garchompAtk,
      { ...blisseyDef, ability: 'Marvel Scale', status: 'brn' },
      { moveId: 89 },
      DEFAULT_FIELD,
    );

    // Defense x1.5 => damage about /1.5
    expect(marvel.max).toBeLessThan(plain.max);
    expect(Math.abs(marvel.max - plain.max / 1.5)).toBeLessThanOrEqual(4);
  });

  it('does not apply to special hits', () => {
    const plain = calculate(charizardSpa, blisseyDef, { moveId: 53 }, DEFAULT_FIELD); // Flamethrower
    const marvel = calculate(
      charizardSpa,
      { ...blisseyDef, ability: 'Marvel Scale', status: 'brn' },
      { moveId: 53 },
      DEFAULT_FIELD,
    );

    expect(marvel.max).toBe(plain.max);
  });
});
