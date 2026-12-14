// PokeCalc — Effective speed / turn order (PokeMMO / Gen 5)
// Verified against mmoshowdown-damage-calc (calc/src/mechanics/util.ts
// getFinalSpeed): stages -> Tailwind x2 and weather/status boosts
// (Chlorophyll/Sand Rush/Swift Swim x2, else Quick Feet x1.5) ->
// Choice Scarf x1.5 -> paralysis /2 unless Quick Feet.

import { calculate } from '../engine/index';
import { getEffectiveSpeed, calcStat } from '../engine/formulas';
import { PokemonInput, FieldState, DEFAULT_FIELD } from '../engine/types';

// Garchomp-like spread: base 102, IV 31, no EVs, neutral-speed nature
const garchompSpe = calcStat('speed', 102, 31, 0, 50, 1.0); // 122

const base = { base: 102, iv: 31, ev: 0, level: 50, nature: 'adamant' };

describe('getEffectiveSpeed', () => {
  it('matches the raw stat with no modifiers', () => {
    expect(getEffectiveSpeed(base)).toBe(garchompSpe);
    expect(garchompSpe).toBe(122);
  });

  it('applies Speed stages', () => {
    expect(getEffectiveSpeed({ ...base, stage: 1 })).toBe(Math.floor(garchompSpe * 1.5));
    expect(getEffectiveSpeed({ ...base, stage: -1 })).toBe(Math.floor(garchompSpe * (2 / 3)));
  });

  it('paralysis halves Speed', () => {
    expect(getEffectiveSpeed({ ...base, status: 'par' })).toBe(Math.floor(garchompSpe / 2));
  });

  it('Quick Feet boosts while statused and ignores the paralysis drop', () => {
    const parQf = getEffectiveSpeed({ ...base, ability: 'Quick Feet', status: 'par' });
    const psnQf = getEffectiveSpeed({ ...base, ability: 'Quick Feet', status: 'psn' });
    expect(parQf).toBe(Math.floor(garchompSpe * 1.5));
    expect(psnQf).toBe(parQf);
    // No status -> no Quick Feet boost
    expect(getEffectiveSpeed({ ...base, ability: 'Quick Feet' })).toBe(garchompSpe);
  });

  it('Choice Scarf boosts 1.5x', () => {
    expect(getEffectiveSpeed({ ...base, item: 'Choice Scarf' })).toBe(
      Math.floor(garchompSpe * 1.5),
    );
  });

  it('Tailwind doubles Speed', () => {
    expect(getEffectiveSpeed({ ...base, tailwind: true })).toBe(garchompSpe * 2);
  });

  it('doubles in their weather only', () => {
    expect(getEffectiveSpeed({ ...base, ability: 'Swift Swim', weather: 'rain' })).toBe(
      garchompSpe * 2,
    );
    expect(getEffectiveSpeed({ ...base, ability: 'Swift Swim', weather: 'sun' })).toBe(garchompSpe);
    expect(getEffectiveSpeed({ ...base, ability: 'Chlorophyll', weather: 'sun' })).toBe(
      garchompSpe * 2,
    );
    expect(getEffectiveSpeed({ ...base, ability: 'Sand Rush', weather: 'sand' })).toBe(
      garchompSpe * 2,
    );
  });

  it('stacks Tailwind with Choice Scarf', () => {
    expect(getEffectiveSpeed({ ...base, tailwind: true, item: 'Choice Scarf' })).toBe(
      Math.floor(Math.floor(garchompSpe * 2) * 1.5),
    );
  });
});

describe('speeds in calculate()', () => {
  const garchompAtk: PokemonInput = {
    speciesId: 445, // base Spe 102
    level: 50,
    nature: 'adamant',
    evs: { attack: 252 },
    ivs: { attack: 31 },
  };
  const blisseyDef: PokemonInput = {
    speciesId: 242, // base Spe 55 -> 75
    level: 50,
    nature: 'bold',
    evs: { defense: 252 },
    ivs: { defense: 31 },
  };

  const field = (patch: Partial<FieldState>): FieldState => ({ ...DEFAULT_FIELD, ...patch });

  it('reports both speeds and the faster side', () => {
    const result = calculate(garchompAtk, blisseyDef, { moveId: 89 }, DEFAULT_FIELD);
    expect(result.attackerSpeed).toBe(122);
    expect(result.defenderSpeed).toBe(75);
    expect(result.fasterName).toBe('Garchomp');
  });

  it('reflects paralysis on the reported speed', () => {
    const result = calculate(
      { ...garchompAtk, status: 'par' },
      blisseyDef,
      { moveId: 89 },
      DEFAULT_FIELD,
    );
    expect(result.attackerSpeed).toBe(61);
    expect(result.fasterName).toBe('Blissey');
  });

  it('reflects Tailwind from either side', () => {
    const tailwind = calculate(
      garchompAtk,
      blisseyDef,
      { moveId: 89 },
      field({ attackerSide: { isTailwind: true } }),
    );
    expect(tailwind.attackerSpeed).toBe(244);

    const defenderTailwind = calculate(
      garchompAtk,
      blisseyDef,
      { moveId: 89 },
      field({ defenderSide: { isTailwind: true } }),
    );
    expect(defenderTailwind.defenderSpeed).toBe(150);
  });

  it('reports a tie when both sides match', () => {
    const mirror = calculate(garchompAtk, { ...garchompAtk }, { moveId: 89 }, DEFAULT_FIELD);
    expect(mirror.attackerSpeed).toBe(mirror.defenderSpeed);
    expect(mirror.fasterName).toBeUndefined();
  });
});
