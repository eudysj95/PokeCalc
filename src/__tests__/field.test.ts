// PokeCalc — Field mechanics (PokeMMO / Gen 5)
// Verified against mmoshowdown-damage-calc (calc/src/mechanics/gen56.ts):
// - Snow: Ice defenders get 1.5x Defense on physical hits (direct stat boost)
// - Sandstorm: Rock defenders get 1.5x SpD on special hits
// - Screens are ignored on critical hits (gen56: !isCritical)
// - Solar Beam: halved power in rain/sand/hail/snow (not in sun)

import { calculate } from '../engine/index';
import { getScreenMultiplier } from '../engine/modifiers';
import { PokemonInput, FieldState, DEFAULT_FIELD } from '../engine/types';

const garchompAtk: PokemonInput = {
  speciesId: 445,
  level: 50,
  nature: 'adamant',
  evs: { attack: 252 },
  ivs: { attack: 31 },
};

const charizardSpa: PokemonInput = {
  speciesId: 6,
  level: 50,
  nature: 'modest',
  evs: { spattack: 252 },
  ivs: { spattack: 31 },
};

const glaceonDef: PokemonInput = {
  speciesId: 471, // Ice
  level: 50,
  nature: 'bold',
  evs: { defense: 252 },
  ivs: { defense: 31 },
};

const tyranitarDef: PokemonInput = {
  speciesId: 248, // Rock/Dark
  level: 50,
  nature: 'bold',
  evs: { defense: 252 },
  ivs: { defense: 31 },
};

const blisseyDef: PokemonInput = {
  speciesId: 242,
  level: 50,
  nature: 'bold',
  evs: { spdefense: 252 },
  ivs: { spdefense: 31 },
};

const field = (patch: Partial<FieldState>): FieldState => ({
  ...DEFAULT_FIELD,
  ...patch,
});

describe('getScreenMultiplier', () => {
  it('halves the matching category', () => {
    expect(getScreenMultiplier(true, true, false)).toBe(0.5);
    expect(getScreenMultiplier(false, false, true)).toBe(0.5);
  });

  it('is ignored on critical hits', () => {
    expect(getScreenMultiplier(true, true, false, true)).toBe(1);
    expect(getScreenMultiplier(false, false, true, true)).toBe(1);
  });
});

describe('Snow and Sandstorm defense boosts', () => {
  it('Snow boosts Ice Defense on physical hits', () => {
    const clear = calculate(garchompAtk, glaceonDef, { moveId: 89 }, DEFAULT_FIELD); // EQ
    const snow = calculate(
      garchompAtk,
      glaceonDef,
      { moveId: 89 },
      field({ weather: 'snow' }),
    );

    expect(Math.abs(snow.max - clear.max / 1.5)).toBeLessThanOrEqual(4);
  });

  it('Snow does not affect special hits', () => {
    const clear = calculate(charizardSpa, glaceonDef, { moveId: 53 }, DEFAULT_FIELD);
    const snow = calculate(
      charizardSpa,
      glaceonDef,
      { moveId: 53 },
      field({ weather: 'snow' }),
    );

    expect(snow.max).toBe(clear.max);
  });

  it('Sandstorm boosts Rock SpD on special hits', () => {
    const clear = calculate(charizardSpa, tyranitarDef, { moveId: 53 }, DEFAULT_FIELD);
    const sand = calculate(
      charizardSpa,
      tyranitarDef,
      { moveId: 53 },
      field({ weather: 'sand' }),
    );

    expect(Math.abs(sand.max - clear.max / 1.5)).toBeLessThanOrEqual(4);
  });

  it('Sandstorm does not affect physical hits', () => {
    const clear = calculate(garchompAtk, tyranitarDef, { moveId: 89 }, DEFAULT_FIELD);
    const sand = calculate(
      garchompAtk,
      tyranitarDef,
      { moveId: 89 },
      field({ weather: 'sand' }),
    );

    expect(sand.max).toBe(clear.max);
  });

  it('Hail has no damage modifier (chip only, noted in the UI)', () => {
    const clear = calculate(garchompAtk, glaceonDef, { moveId: 89 }, DEFAULT_FIELD);
    const hail = calculate(
      garchompAtk,
      glaceonDef,
      { moveId: 89 },
      field({ weather: 'hail' }),
    );

    expect(hail.max).toBe(clear.max);
  });
});

describe('screens', () => {
  it('Reflect halves physical damage but not on a crit', () => {
    const plain = calculate(garchompAtk, blisseyDef, { moveId: 89 }, DEFAULT_FIELD);
    const reflected = calculate(
      garchompAtk,
      blisseyDef,
      { moveId: 89 },
      field({ defenderSide: { isReflect: true } }),
    );
    expect(Math.abs(reflected.max - plain.max / 2)).toBeLessThanOrEqual(3);

    const critPlain = calculate(
      { ...garchompAtk, isCritical: true },
      blisseyDef,
      { moveId: 89 },
      DEFAULT_FIELD,
    );
    const critReflected = calculate(
      { ...garchompAtk, isCritical: true },
      blisseyDef,
      { moveId: 89 },
      field({ defenderSide: { isReflect: true } }),
    );
    expect(critReflected.max).toBe(critPlain.max);
  });

  it('Light Screen halves special damage', () => {
    const plain = calculate(charizardSpa, blisseyDef, { moveId: 53 }, DEFAULT_FIELD);
    const screened = calculate(
      charizardSpa,
      blisseyDef,
      { moveId: 53 },
      field({ defenderSide: { isLightScreen: true } }),
    );
    expect(Math.abs(screened.max - plain.max / 2)).toBeLessThanOrEqual(3);
  });
});

describe('Solar Beam weather rule', () => {
  it('halves power in rain', () => {
    const clear = calculate(charizardSpa, blisseyDef, { moveId: 76 }, DEFAULT_FIELD);
    const rain = calculate(
      charizardSpa,
      blisseyDef,
      { moveId: 76 },
      field({ weather: 'rain' }),
    );

    expect(Math.abs(rain.max - clear.max / 2)).toBeLessThanOrEqual(3);
  });

  it('keeps full power in sun and clear weather', () => {
    const clear = calculate(charizardSpa, blisseyDef, { moveId: 76 }, DEFAULT_FIELD);
    const sun = calculate(
      charizardSpa,
      blisseyDef,
      { moveId: 76 },
      field({ weather: 'sun' }),
    );

    expect(sun.max).toBe(clear.max);
  });
});
