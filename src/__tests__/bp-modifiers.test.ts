// PokeCalc — Base-power ability/item modifier stage (PokeMMO / Gen 5)
// Verified against smogon/damage-calc gen56.ts (golden-test reference):
// - bpMods chain is mutually exclusive: Technician/Flare Boost/Toxic Boost |
//   Sand Force | Reckless/Iron Fist — only the first match applies
// - Punching Glove: 4506 (1.1x) only for punch-flagged moves (stacks)
// - Sheer Force: 5325 (1.3x) only when the move has secondaries (stacks)
// - Sharpness: 6144 (1.5x) for slicing-flagged moves (stacks)

import { calculate } from '../engine/index';
import { getBpMods, ModifierContext } from '../engine/modifiers';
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

const base: ModifierContext = {
  attackerType1: 'FIGHTING',
  moveType: 'FIGHTING',
  defenderTypes: ['NORMAL'],
  isSTAB: false,
  isCritical: false,
  isPhysical: true,
  isSpecial: false,
  defenderSide: {},
  basePower: 40,
  moveName: 'Mach Punch',
};

describe('getBpMods — mutually exclusive chain', () => {
  it('Technician boosts BP <= 60 to 6144 (1.5x)', () => {
    expect(getBpMods({ ...base, attackerAbility: 'Technician' })).toContain(6144);
    expect(getBpMods({ ...base, attackerAbility: 'Technician', basePower: 60 })).toContain(6144);
    expect(getBpMods({ ...base, attackerAbility: 'Technician', basePower: 61 })).toEqual([]);
  });

  it('Flare Boost boosts special damage while burned', () => {
    expect(
      getBpMods({ ...base, attackerAbility: 'Flare Boost', attackerStatus: 'brn', isPhysical: false, isSpecial: true }),
    ).toContain(6144);
    expect(
      getBpMods({ ...base, attackerAbility: 'Flare Boost', isPhysical: false, isSpecial: true }),
    ).toEqual([]);
  });

  it('Toxic Boost boosts physical damage while poisoned', () => {
    expect(getBpMods({ ...base, attackerAbility: 'Toxic Boost', attackerStatus: 'psn' })).toContain(6144);
    expect(getBpMods({ ...base, attackerAbility: 'Toxic Boost', attackerStatus: 'tox' })).toContain(6144);
    expect(getBpMods({ ...base, attackerAbility: 'Toxic Boost', attackerStatus: 'brn' })).toEqual([]);
  });

  it('Technician wins over Iron Fist (chain exclusivity)', () => {
    // Bullet Punch: BP 40 + punch — only Technician (6144), not Iron Fist too
    expect(
      getBpMods({ ...base, attackerAbility: 'Technician', moveFlags: punch }),
    ).toEqual([6144]);
  });

  it('Iron Fist boosts punch moves to 4915 (1.2x)', () => {
    expect(getBpMods({ ...base, attackerAbility: 'Iron Fist', moveFlags: punch })).toContain(4915);
    expect(getBpMods({ ...base, attackerAbility: 'Iron Fist', moveFlags: { contact: true } })).toEqual([]);
  });

  it('Reckless boosts recoil and crash moves to 4915', () => {
    expect(getBpMods({ ...base, attackerAbility: 'Reckless', moveFlags: recoil })).toContain(4915);
    expect(getBpMods({ ...base, attackerAbility: 'Reckless', moveFlags: crash })).toContain(4915);
    expect(getBpMods({ ...base, attackerAbility: 'Reckless', moveFlags: { contact: true } })).toEqual([]);
  });

  it('Sand Force boosts Rock/Ground/Steel in sand to 5325 (1.3x)', () => {
    expect(
      getBpMods({ ...base, attackerAbility: 'Sand Force', moveType: 'ROCK', weather: 'sand' }),
    ).toContain(5325);
    expect(
      getBpMods({ ...base, attackerAbility: 'Sand Force', moveType: 'ROCK', weather: 'sun' }),
    ).toEqual([]);
    expect(
      getBpMods({ ...base, attackerAbility: 'Sand Force', moveType: 'WATER', weather: 'sand' }),
    ).toEqual([]);
  });
});

describe('getBpMods — separate modifiers', () => {
  it('Sheer Force boosts 5325 (1.3x) only when the move has secondaries', () => {
    expect(getBpMods({ ...base, attackerAbility: 'Sheer Force', hasSecondary: true })).toContain(5325);
    expect(getBpMods({ ...base, attackerAbility: 'Sheer Force', hasSecondary: undefined })).toEqual([]);
  });

  it('Sharpness boosts slicing moves to 6144 (1.5x)', () => {
    expect(getBpMods({ ...base, attackerAbility: 'Sharpness', moveFlags: slicing })).toContain(6144);
    expect(getBpMods({ ...base, attackerAbility: 'Sharpness', moveFlags: punch })).toEqual([]);
  });

  it('Sheer Force stacks with item modifiers (Black Belt + secondary)', () => {
    // Sheer Force is NOT part of the exclusive chain — it stacks with items
    expect(
      getBpMods({
        ...base,
        attackerAbility: 'Sheer Force',
        hasSecondary: true,
        attackerItem: 'Black Belt',
      }),
    ).toEqual([5325, 4915]);
  });
});

describe('getBpMods — Punching Glove', () => {
  it('boosts punch moves to 4506 (1.1x)', () => {
    expect(getBpMods({ ...base, attackerItem: 'Punching Glove', moveFlags: punch })).toContain(4506);
  });

  it('does not boost non-punch moves', () => {
    expect(getBpMods({ ...base, attackerItem: 'Punching Glove' })).toEqual([]);
    expect(
      getBpMods({ ...base, attackerItem: 'Punching Glove', moveFlags: { contact: true } }),
    ).toEqual([]);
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
