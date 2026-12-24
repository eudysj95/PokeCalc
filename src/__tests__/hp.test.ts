// PokeCalc — Current HP mechanics (PokeMMO / Gen 5)
// Verified against mmoshowdown-damage-calc (calc/src/mechanics/gen56.ts):
// - Multiscale: 0.5x only while defender.curHP === defender.maxHP
// - Blaze/Torrent/Overgrow/Swarm: 1.5x (atMods) when curHP <= maxHP / 3
// - KO chance rolls against the defender's CURRENT HP

import { calculate } from '../engine/index';
import { getAtMods, isBurnApplied, ModifierContext } from '../engine/modifiers';
import { calcStat } from '../engine/formulas';
import { PokemonInput, DEFAULT_FIELD } from '../engine/types';

const garchompAtk: PokemonInput = {
  speciesId: 445,
  level: 50,
  nature: 'adamant',
  evs: { attack: 252 },
  ivs: { attack: 31 },
};

const charizardSpa: PokemonInput = {
  speciesId: 6, // Charizard (Blaze), max HP 153 at this spread
  level: 50,
  nature: 'modest',
  evs: { spattack: 252 },
  ivs: { spattack: 31 },
};

const blisseyDef: PokemonInput = {
  speciesId: 242,
  level: 50,
  nature: 'bold',
  evs: { defense: 252 },
  ivs: { defense: 31 },
};

// Blissey: 255 base, IV 31, no HP EVs (the spread only has Defense EVs)
const blisseyMaxHp = calcStat('hp', 255, 31, 0, 50, 1);
const charizardMaxHp = calcStat('hp', 78, 31, 0, 50, 1);

const hpBoostCtx = (patch: Partial<ModifierContext>): ModifierContext => ({
  attackerType1: 'NORMAL',
  moveType: 'NORMAL',
  defenderTypes: ['NORMAL'],
  isSTAB: false,
  isCritical: false,
  isPhysical: true,
  isSpecial: false,
  defenderSide: {},
  ...patch,
});

describe('getAtMods — starter-family HP boosts', () => {
  it('Blaze boosts Fire moves at 1/3 HP or below', () => {
    expect(
      getAtMods(hpBoostCtx({ attackerAbility: 'Blaze', moveType: 'FIRE', attackerCurrentHp: 50, attackerMaxHp: 153 })),
    ).toContain(6144);
    expect(
      getAtMods(hpBoostCtx({ attackerAbility: 'Blaze', moveType: 'FIRE', attackerCurrentHp: 51, attackerMaxHp: 153 })),
    ).toContain(6144); // 51 * 3 = 153 <= 153
  });

  it('Blaze does not boost above 1/3 HP or other types', () => {
    expect(
      getAtMods(hpBoostCtx({ attackerAbility: 'Blaze', moveType: 'FIRE', attackerCurrentHp: 52, attackerMaxHp: 153 })),
    ).toEqual([]);
    expect(
      getAtMods(hpBoostCtx({ attackerAbility: 'Blaze', moveType: 'ELECTRIC', attackerCurrentHp: 10, attackerMaxHp: 153 })),
    ).toEqual([]);
  });

  it('covers Torrent/Overgrow/Swarm with their move types', () => {
    expect(getAtMods(hpBoostCtx({ attackerAbility: 'Torrent', moveType: 'WATER', attackerCurrentHp: 10, attackerMaxHp: 100 }))).toContain(6144);
    expect(getAtMods(hpBoostCtx({ attackerAbility: 'Overgrow', moveType: 'GRASS', attackerCurrentHp: 10, attackerMaxHp: 100 }))).toContain(6144);
    expect(getAtMods(hpBoostCtx({ attackerAbility: 'Swarm', moveType: 'BUG', attackerCurrentHp: 10, attackerMaxHp: 100 }))).toContain(6144);
    expect(getAtMods(hpBoostCtx({ attackerAbility: 'Swarm', moveType: 'BUG', attackerCurrentHp: 34, attackerMaxHp: 100 }))).toEqual([]);
  });

  it('burn stacks with the HP boost (both apply)', () => {
    // atMods 6144 (Blaze) and burn /2 are independent in gen56
    expect(
      getAtMods(hpBoostCtx({ attackerAbility: 'Blaze', moveType: 'FIRE', attackerCurrentHp: 10, attackerMaxHp: 153 })),
    ).toContain(6144);
    expect(isBurnApplied('brn', 'Blaze', 'Flamethrower', true)).toBe(true);
  });

  it('Guts still requires a status', () => {
    expect(getAtMods(hpBoostCtx({ attackerAbility: 'Guts' }))).toEqual([]);
    expect(getAtMods(hpBoostCtx({ attackerAbility: 'Guts', attackerStatus: 'psn' }))).toContain(6144);
  });
});

describe('Multiscale in calculate()', () => {
  it('halves damage only at full HP', () => {
    const noAbility = calculate(garchompAtk, blisseyDef, { moveId: 89 }, DEFAULT_FIELD);
    const fullHp = calculate(
      garchompAtk,
      { ...blisseyDef, ability: 'Multiscale' },
      { moveId: 89 },
      DEFAULT_FIELD,
    );
    const hurt = calculate(
      garchompAtk,
      { ...blisseyDef, ability: 'Multiscale', currentHp: blisseyMaxHp - 1 },
      { moveId: 89 },
      DEFAULT_FIELD,
    );

    expect(Math.abs(fullHp.max - noAbility.max / 2)).toBeLessThanOrEqual(3);
    expect(hurt.max).toBe(noAbility.max);
  });

  it('explicit full HP equals the default', () => {
    const defaultFull = calculate(
      garchompAtk,
      { ...blisseyDef, ability: 'Multiscale' },
      { moveId: 89 },
      DEFAULT_FIELD,
    );
    const explicitFull = calculate(
      garchompAtk,
      { ...blisseyDef, ability: 'Multiscale', currentHp: blisseyMaxHp },
      { moveId: 89 },
      DEFAULT_FIELD,
    );
    expect(explicitFull.max).toBe(defaultFull.max);
  });
});

describe('Blaze in calculate()', () => {
  it('boosts Flamethrower at low HP but not at full HP', () => {
    const plain = calculate(charizardSpa, blisseyDef, { moveId: 53 }, DEFAULT_FIELD);
    const fullHpBlaze = calculate(
      { ...charizardSpa, ability: 'Blaze' },
      blisseyDef,
      { moveId: 53 },
      DEFAULT_FIELD,
    );
    const lowHpBlaze = calculate(
      { ...charizardSpa, ability: 'Blaze', currentHp: Math.floor(charizardMaxHp / 3) },
      blisseyDef,
      { moveId: 53 },
      DEFAULT_FIELD,
    );

    // Regression: at full HP Blaze must NOT boost (the old code gave 1.3x always)
    expect(fullHpBlaze.max).toBe(plain.max);
    expect(Math.abs(lowHpBlaze.max - plain.max * 1.5)).toBeLessThanOrEqual(4);
  });
});

describe('KO chance uses current HP', () => {
  it('rises to 100% when the defender is low', () => {
    const full = calculate(garchompAtk, blisseyDef, { moveId: 89 }, DEFAULT_FIELD);
    const hurt = calculate(
      garchompAtk,
      { ...blisseyDef, currentHp: 100 },
      { moveId: 89 },
      DEFAULT_FIELD,
    );

    expect(hurt.koPct).toBe(100);
    expect(hurt.koPct).toBeGreaterThan(full.koPct);
    // Max HP is still reported for the display
    expect(hurt.defenderHp).toBe(blisseyMaxHp);
    expect(hurt.defenderCurrentHp).toBe(100);
  });
});
