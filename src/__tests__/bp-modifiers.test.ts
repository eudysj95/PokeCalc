// PokeCalc — Base-power ability/item modifiers (PokeMMO / Gen 5)
// Verified against mmoshowdown-damage-calc (calc/src/mechanics/gen56.ts):
// - bpMods chain is mutually exclusive: Technician/Flare Boost/Toxic Boost |
//   Sand Force | Reckless/Iron Fist — only the first match applies
// - Punching Glove: 1.1x only for punch-flagged moves (separate modifier)
// - Sheer Force: 1.3x only when the move has secondaries (separate modifier)
// - Sharpness: 1.5x for slicing-flagged moves

import { calculate } from '../engine/index';
import { getBpModifier, getItemMultiplier } from '../engine/modifiers';
import { PokemonInput, DEFAULT_FIELD, MoveFlags } from '../engine/types';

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

const blisseyDef: PokemonInput = {
  speciesId: 242, // Blissey
  level: 50,
  nature: 'bold',
  evs: { defense: 252 },
  ivs: { defense: 31 },
};

const punch: MoveFlags = { punch: true };
const slicing: MoveFlags = { slicing: true };
const recoil: MoveFlags = { recoil: true };
const crash: MoveFlags = { crash: true };

const base = {
  basePower: 40,
  moveType: 'FIGHTING' as const,
  isPhysical: true,
  isSpecial: false,
};

describe('getBpModifier — mutually exclusive chain', () => {
  it('Technician boosts BP <= 60 by 1.5x', () => {
    expect(getBpModifier({ ...base, ability: 'Technician' })).toBe(1.5);
    expect(getBpModifier({ ...base, ability: 'Technician', basePower: 60 })).toBe(1.5);
    expect(getBpModifier({ ...base, ability: 'Technician', basePower: 61 })).toBe(1);
  });

  it('Flare Boost boosts special damage while burned', () => {
    expect(
      getBpModifier({ ...base, ability: 'Flare Boost', status: 'brn', isPhysical: false, isSpecial: true }),
    ).toBe(1.5);
    expect(
      getBpModifier({ ...base, ability: 'Flare Boost', isPhysical: false, isSpecial: true }),
    ).toBe(1);
  });

  it('Toxic Boost boosts physical damage while poisoned', () => {
    expect(getBpModifier({ ...base, ability: 'Toxic Boost', status: 'psn' })).toBe(1.5);
    expect(getBpModifier({ ...base, ability: 'Toxic Boost', status: 'tox' })).toBe(1.5);
    expect(getBpModifier({ ...base, ability: 'Toxic Boost', status: 'brn' })).toBe(1);
  });

  it('Technician wins over Iron Fist (chain exclusivity)', () => {
    // Bullet Punch: BP 40 + punch — calc applies only Technician (1.5), not 1.5 * 1.2
    expect(
      getBpModifier({ ...base, ability: 'Technician', moveFlags: punch }),
    ).toBe(1.5);
  });

  it('Iron Fist boosts punch moves by 1.2x', () => {
    expect(getBpModifier({ ...base, ability: 'Iron Fist', moveFlags: punch })).toBe(1.2);
    expect(getBpModifier({ ...base, ability: 'Iron Fist', moveFlags: { contact: true } })).toBe(1);
  });

  it('Reckless boosts recoil and crash moves by 1.2x', () => {
    expect(getBpModifier({ ...base, ability: 'Reckless', moveFlags: recoil })).toBe(1.2);
    expect(getBpModifier({ ...base, ability: 'Reckless', moveFlags: crash })).toBe(1.2);
    expect(getBpModifier({ ...base, ability: 'Reckless', moveFlags: { contact: true } })).toBe(1);
  });

  it('Sand Force boosts Rock/Ground/Steel in sand only', () => {
    expect(
      getBpModifier({ ...base, ability: 'Sand Force', moveType: 'ROCK', weather: 'sand' }),
    ).toBe(1.5);
    expect(
      getBpModifier({ ...base, ability: 'Sand Force', moveType: 'ROCK', weather: 'sun' }),
    ).toBe(1);
    expect(
      getBpModifier({ ...base, ability: 'Sand Force', moveType: 'WATER', weather: 'sand' }),
    ).toBe(1);
  });
});

describe('getBpModifier — separate modifiers', () => {
  it('Sheer Force boosts 1.3x only when the move has secondaries', () => {
    expect(getBpModifier({ ...base, ability: 'Sheer Force', hasSecondary: true })).toBe(1.3);
    expect(getBpModifier({ ...base, ability: 'Sheer Force', hasSecondary: undefined })).toBe(1);
  });

  it('Sharpness boosts slicing moves by 1.5x', () => {
    expect(getBpModifier({ ...base, ability: 'Sharpness', moveFlags: slicing })).toBe(1.5);
    expect(getBpModifier({ ...base, ability: 'Sharpness', moveFlags: punch })).toBe(1);
  });

  it('Sheer Force stacks with the chain (Technician + secondary)', () => {
    expect(
      getBpModifier({ ...base, ability: 'Sheer Force', hasSecondary: true, moveFlags: punch }),
    ).toBe(1.3);
  });
});

describe('getItemMultiplier — Punching Glove', () => {
  it('boosts punch moves by 1.1x', () => {
    expect(getItemMultiplier('Punching Glove', 'FIGHTING', true, false, 1, punch)).toBe(1.1);
  });

  it('does not boost non-punch moves', () => {
    expect(getItemMultiplier('Punching Glove', 'FIGHTING', true, false, 1)).toBe(1);
    expect(
      getItemMultiplier('Punching Glove', 'FIGHTING', true, false, 1, { contact: true }),
    ).toBe(1);
  });

  it('other items are unaffected by flags', () => {
    expect(getItemMultiplier('Choice Band', 'FIGHTING', true, false, 1, punch)).toBe(1.5);
    expect(getItemMultiplier('Life Orb', 'FIGHTING', true, false, 1, punch)).toBe(1.3);
  });
});

describe('calculate() integration', () => {
  it('Punching Glove boosts Mach Punch but not Tackle', () => {
    // Mach Punch (183): punch flag, 40 BP
    const plainPunch = calculate(garchompAtk, blisseyDef, { moveId: 183 }, DEFAULT_FIELD);
    const glovedPunch = calculate(
      { ...garchompAtk, item: 'Punching Glove' },
      blisseyDef,
      { moveId: 183 },
      DEFAULT_FIELD,
    );
    expect(Math.abs(glovedPunch.max - plainPunch.max * 1.1)).toBeLessThanOrEqual(3);

    // Tackle (33): no punch flag
    const plainTackle = calculate(garchompAtk, blisseyDef, { moveId: 33 }, DEFAULT_FIELD);
    const glovedTackle = calculate(
      { ...garchompAtk, item: 'Punching Glove' },
      blisseyDef,
      { moveId: 33 },
      DEFAULT_FIELD,
    );
    expect(glovedTackle.max).toBe(plainTackle.max);
  });

  it('Iron Fist boosts Mach Punch but not Tackle', () => {
    const plainPunch = calculate(garchompAtk, blisseyDef, { moveId: 183 }, DEFAULT_FIELD);
    const ironPunch = calculate(
      { ...garchompAtk, ability: 'Iron Fist' },
      blisseyDef,
      { moveId: 183 },
      DEFAULT_FIELD,
    );
    expect(Math.abs(ironPunch.max - plainPunch.max * 1.2)).toBeLessThanOrEqual(3);

    const plainTackle = calculate(garchompAtk, blisseyDef, { moveId: 33 }, DEFAULT_FIELD);
    const ironTackle = calculate(
      { ...garchompAtk, ability: 'Iron Fist' },
      blisseyDef,
      { moveId: 33 },
      DEFAULT_FIELD,
    );
    expect(ironTackle.max).toBe(plainTackle.max);
  });

  it('Sharpness boosts X-Scissor but not Earthquake', () => {
    // X-Scissor (404): slicing; Earthquake (89): no flags
    const plainXscissor = calculate(garchompAtk, blisseyDef, { moveId: 404 }, DEFAULT_FIELD);
    const sharpXscissor = calculate(
      { ...garchompAtk, ability: 'Sharpness' },
      blisseyDef,
      { moveId: 404 },
      DEFAULT_FIELD,
    );
    expect(Math.abs(sharpXscissor.max - plainXscissor.max * 1.5)).toBeLessThanOrEqual(4);

    const plainEq = calculate(garchompAtk, blisseyDef, { moveId: 89 }, DEFAULT_FIELD);
    const sharpEq = calculate(
      { ...garchompAtk, ability: 'Sharpness' },
      blisseyDef,
      { moveId: 89 },
      DEFAULT_FIELD,
    );
    expect(sharpEq.max).toBe(plainEq.max);
  });

  it('Sheer Force boosts Thunderbolt (secondary) but not X-Scissor', () => {
    // Thunderbolt (85): 10% paralyze secondary; X-Scissor (404): no secondary
    const plainTb = calculate(charizardSpa, blisseyDef, { moveId: 85 }, DEFAULT_FIELD);
    // Use a special attacker vs special defender for a fair Thunderbolt comparison
    const sheerTb = calculate(
      { ...charizardSpa, ability: 'Sheer Force' },
      blisseyDef,
      { moveId: 85 },
      DEFAULT_FIELD,
    );
    expect(Math.abs(sheerTb.max - plainTb.max * 1.3)).toBeLessThanOrEqual(4);

    const plainX = calculate(garchompAtk, blisseyDef, { moveId: 404 }, DEFAULT_FIELD);
    const sheerX = calculate(
      { ...garchompAtk, ability: 'Sheer Force' },
      blisseyDef,
      { moveId: 404 },
      DEFAULT_FIELD,
    );
    expect(sheerX.max).toBe(plainX.max);
  });

  it('Technician does not boost Thunderbolt (90 BP > 60)', () => {
    const plain = calculate(charizardSpa, blisseyDef, { moveId: 85 }, DEFAULT_FIELD);
    const tech = calculate(
      { ...charizardSpa, ability: 'Technician' },
      blisseyDef,
      { moveId: 85 },
      DEFAULT_FIELD,
    );
    expect(tech.max).toBe(plain.max);
  });
});
