// PokeCalc — Defender abilities and items (PokeMMO / Gen 5)
// Verified against mmoshowdown-damage-calc (calc/src/mechanics/gen56.ts):
// - Immunities: Wonder Guard, Levitate, Sap Sipper, Flash Fire, Water/Electric
//   absorbers, Soundproof, Air Balloon (item)
// - Mold Breaker/Teravolt/Turboblaze ignore the defender's ability
// - Solid Rock/Filter 0.75x SE; Thick Fat 0.5x Fire/Ice; Heatproof 0.5x Fire;
//   Dry Skin 1.25x Fire; Multiscale 0.5x at full HP (full-HP assumption)
// - Eviolite 1.5x Def/SpD while NFE; Assault Vest 1.5x SpD;
//   Soul Dew 1.5x SpA/SpD for Latios/Latias

import { calculate } from '../engine/index';
import { isMoveImmune, getAtMods, getBpMods, getFinalMods, ModifierContext } from '../engine/modifiers';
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

const blisseyDef: PokemonInput = {
  speciesId: 242, // Blissey
  level: 50,
  nature: 'bold',
  evs: { defense: 252 },
  ivs: { defense: 31 },
};

const venusaurDef: PokemonInput = {
  speciesId: 3, // Venusaur (Grass/Poison)
  level: 50,
  nature: 'bold',
  evs: { defense: 252 },
  ivs: { defense: 31 },
};

const gibleDef: PokemonInput = {
  speciesId: 443, // Gible (NFE)
  level: 50,
  nature: 'bold',
  evs: { defense: 252 },
  ivs: { defense: 31 },
};

const shedinjaDef: PokemonInput = {
  speciesId: 292, // Shedinja
  level: 50,
  nature: 'hardy',
  evs: {},
  ivs: {},
  ability: 'Wonder Guard',
};

const ctx = (patch: Partial<ModifierContext>): ModifierContext => ({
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

describe('isMoveImmune', () => {
  it('Levitate immunizes against Ground', () => {
    expect(isMoveImmune(ctx({ moveType: 'GROUND', defenderAbility: 'Levitate' }), 1)).toBe(true);
    expect(isMoveImmune(ctx({ moveType: 'FIGHTING', defenderAbility: 'Levitate' }), 1)).toBe(false);
  });

  it('Air Balloon immunizes against Ground (item, not ability)', () => {
    expect(isMoveImmune(ctx({ moveType: 'GROUND', defenderItem: 'Air Balloon' }), 1)).toBe(true);
    expect(isMoveImmune(ctx({ moveType: 'GROUND', defenderItem: 'Leftovers' }), 1)).toBe(false);
  });

  it('absorbers immunize their type', () => {
    expect(isMoveImmune(ctx({ moveType: 'ELECTRIC', defenderAbility: 'Volt Absorb' }), 1)).toBe(true);
    expect(isMoveImmune(ctx({ moveType: 'WATER', defenderAbility: 'Water Absorb' }), 1)).toBe(true);
    expect(isMoveImmune(ctx({ moveType: 'WATER', defenderAbility: 'Storm Drain' }), 1)).toBe(true);
    expect(isMoveImmune(ctx({ moveType: 'ELECTRIC', defenderAbility: 'Lightning Rod' }), 1)).toBe(true);
    expect(isMoveImmune(ctx({ moveType: 'ELECTRIC', defenderAbility: 'Motor Drive' }), 1)).toBe(true);
    expect(isMoveImmune(ctx({ moveType: 'FIRE', defenderAbility: 'Flash Fire' }), 1)).toBe(true);
    expect(isMoveImmune(ctx({ moveType: 'GRASS', defenderAbility: 'Sap Sipper' }), 1)).toBe(true);
  });

  it('Soundproof immunizes sound moves only', () => {
    expect(isMoveImmune(ctx({ moveFlags: { sound: true }, defenderAbility: 'Soundproof' }), 1)).toBe(true);
    expect(isMoveImmune(ctx({ defenderAbility: 'Soundproof' }), 1)).toBe(false);
  });

  it('Wonder Guard blocks neutral and resisted hits but not SE', () => {
    expect(isMoveImmune(ctx({ defenderAbility: 'Wonder Guard' }), 1)).toBe(true);
    expect(isMoveImmune(ctx({ defenderAbility: 'Wonder Guard' }), 0.5)).toBe(true);
    expect(isMoveImmune(ctx({ defenderAbility: 'Wonder Guard' }), 2)).toBe(false);
  });
});

describe('defender mods by stage', () => {
  it('Solid Rock/Filter reduce super-effective damage in the final stage (3072)', () => {
    expect(getFinalMods(ctx({ defenderAbility: 'Solid Rock', moveType: 'FIRE', defenderTypes: ['GRASS'] }))).toContain(3072);
    expect(getFinalMods(ctx({ defenderAbility: 'Solid Rock', moveType: 'FIRE' }))).toEqual([]);
    expect(getFinalMods(ctx({ defenderAbility: 'Filter', moveType: 'FIRE', defenderTypes: ['GRASS'] }))).toContain(3072);
  });

  it('Thick Fat halves Fire/Ice in the attack stage (2048)', () => {
    expect(getAtMods(ctx({ defenderAbility: 'Thick Fat', moveType: 'FIRE' }))).toContain(2048);
    expect(getAtMods(ctx({ defenderAbility: 'Thick Fat', moveType: 'ICE' }))).toContain(2048);
    expect(getAtMods(ctx({ defenderAbility: 'Thick Fat', moveType: 'WATER' }))).toEqual([]);
  });

  it('Heatproof halves Fire / Dry Skin boosts Fire in the base-power stage', () => {
    expect(getBpMods(ctx({ defenderAbility: 'Heatproof', moveType: 'FIRE' }))).toContain(2048);
    expect(getBpMods(ctx({ defenderAbility: 'Dry Skin', moveType: 'FIRE' }))).toContain(5120);
    expect(getBpMods(ctx({ defenderAbility: 'Heatproof', moveType: 'WATER' }))).toEqual([]);
  });

  it('Multiscale halves damage in the final stage (2048)', () => {
    expect(getFinalMods(ctx({ defenderAbility: 'Multiscale' }))).toContain(2048);
    expect(getFinalMods(ctx({}))).toEqual([]);
  });
});

describe('immunities in calculate()', () => {
  it('Levitate blocks Earthquake', () => {
    const plain = calculate(garchompAtk, blisseyDef, { moveId: 89 }, DEFAULT_FIELD);
    const levitate = calculate(
      garchompAtk,
      { ...blisseyDef, ability: 'Levitate' },
      { moveId: 89 },
      DEFAULT_FIELD,
    );

    expect(plain.max).toBeGreaterThan(0);
    expect(levitate.max).toBe(0);
    expect(levitate.description).toContain('no effect');
  });

  it('Air Balloon blocks Earthquake', () => {
    const balloon = calculate(
      garchompAtk,
      { ...blisseyDef, item: 'Air Balloon' },
      { moveId: 89 },
      DEFAULT_FIELD,
    );
    expect(balloon.max).toBe(0);
  });

  it('Volt Absorb blocks Thunderbolt', () => {
    const absorb = calculate(
      charizardSpa,
      { ...blisseyDef, ability: 'Volt Absorb' },
      { moveId: 85 },
      DEFAULT_FIELD,
    );
    expect(absorb.max).toBe(0);
  });

  it('Soundproof blocks Bug Buzz but not Earthquake', () => {
    const soundproof = calculate(
      charizardSpa,
      { ...blisseyDef, ability: 'Soundproof' },
      { moveId: 405 }, // Bug Buzz (sound)
      DEFAULT_FIELD,
    );
    expect(soundproof.max).toBe(0);

    const eq = calculate(
      garchompAtk,
      { ...blisseyDef, ability: 'Soundproof' },
      { moveId: 89 },
      DEFAULT_FIELD,
    );
    expect(eq.max).toBeGreaterThan(0);
  });

  it('Wonder Guard blocks neutral hits but allows super-effective ones', () => {
    // EQ vs Shedinja (Bug/Ghost): Ground is resisted (0.5) -> blocked
    const neutral = calculate(garchompAtk, shedinjaDef, { moveId: 89 }, DEFAULT_FIELD);
    expect(neutral.max).toBe(0);

    // Flamethrower vs Shedinja: Fire is 2x vs Bug -> allowed
    const se = calculate(charizardSpa, shedinjaDef, { moveId: 53 }, DEFAULT_FIELD);
    expect(se.max).toBeGreaterThan(0);
  });

  it('Mold Breaker ignores Levitate', () => {
    const blocked = calculate(
      garchompAtk,
      { ...blisseyDef, ability: 'Levitate' },
      { moveId: 89 },
      DEFAULT_FIELD,
    );
    const moldBreaker = calculate(
      { ...garchompAtk, ability: 'Mold Breaker' },
      { ...blisseyDef, ability: 'Levitate' },
      { moveId: 89 },
      DEFAULT_FIELD,
    );

    expect(blocked.max).toBe(0);
    expect(moldBreaker.max).toBeGreaterThan(0);
  });
});

describe('defender damage reduction in calculate()', () => {
  it('Multiscale halves damage', () => {
    const plain = calculate(garchompAtk, blisseyDef, { moveId: 89 }, DEFAULT_FIELD);
    const multi = calculate(
      garchompAtk,
      { ...blisseyDef, ability: 'Multiscale' },
      { moveId: 89 },
      DEFAULT_FIELD,
    );
    expect(Math.abs(multi.max - plain.max / 2)).toBeLessThanOrEqual(3);
  });

  it('Solid Rock reduces super-effective Fire vs Venusaur to 0.75x', () => {
    const plain = calculate(charizardSpa, venusaurDef, { moveId: 53 }, DEFAULT_FIELD); // Flamethrower 2x
    const solid = calculate(
      charizardSpa,
      { ...venusaurDef, ability: 'Solid Rock' },
      { moveId: 53 },
      DEFAULT_FIELD,
    );
    expect(Math.abs(solid.max - plain.max * 0.75)).toBeLessThanOrEqual(3);
  });

  it('Thick Fat halves Fire damage', () => {
    const plain = calculate(charizardSpa, blisseyDef, { moveId: 53 }, DEFAULT_FIELD);
    const thick = calculate(
      charizardSpa,
      { ...blisseyDef, ability: 'Thick Fat' },
      { moveId: 53 },
      DEFAULT_FIELD,
    );
    expect(Math.abs(thick.max - plain.max / 2)).toBeLessThanOrEqual(3);
  });

  it('Dry Skin boosts Fire damage to 1.25x', () => {
    const plain = calculate(charizardSpa, blisseyDef, { moveId: 53 }, DEFAULT_FIELD);
    const dry = calculate(
      charizardSpa,
      { ...blisseyDef, ability: 'Dry Skin' },
      { moveId: 53 },
      DEFAULT_FIELD,
    );
    expect(Math.abs(dry.max - plain.max * 1.25)).toBeLessThanOrEqual(3);
  });
});

describe('defender items in calculate()', () => {
  it('Eviolite boosts Gible (NFE) but not Garchomp', () => {
    const plain = calculate(garchompAtk, gibleDef, { moveId: 89 }, DEFAULT_FIELD);
    const evio = calculate(
      garchompAtk,
      { ...gibleDef, item: 'Eviolite' },
      { moveId: 89 },
      DEFAULT_FIELD,
    );
    // Defense x1.5 => damage /1.5
    expect(Math.abs(evio.max - plain.max / 1.5)).toBeLessThanOrEqual(4);

    const plainGarchomp = calculate(garchompAtk, blisseyDef, { moveId: 89 }, DEFAULT_FIELD);
    const evioGarchomp = calculate(
      garchompAtk,
      { ...blisseyDef, item: 'Eviolite' },
      { moveId: 89 },
      DEFAULT_FIELD,
    );
    expect(evioGarchomp.max).toBe(plainGarchomp.max);
  });

  it('Assault Vest boosts SpD on special hits only', () => {
    const plainSpecial = calculate(charizardSpa, blisseyDef, { moveId: 53 }, DEFAULT_FIELD);
    const avSpecial = calculate(
      charizardSpa,
      { ...blisseyDef, item: 'Assault Vest' },
      { moveId: 53 },
      DEFAULT_FIELD,
    );
    expect(Math.abs(avSpecial.max - plainSpecial.max / 1.5)).toBeLessThanOrEqual(4);

    const plainPhysical = calculate(garchompAtk, blisseyDef, { moveId: 89 }, DEFAULT_FIELD);
    const avPhysical = calculate(
      garchompAtk,
      { ...blisseyDef, item: 'Assault Vest' },
      { moveId: 89 },
      DEFAULT_FIELD,
    );
    expect(avPhysical.max).toBe(plainPhysical.max);
  });

  it('Soul Dew boosts Latios SpA/SpD on special hits', () => {
    const latiosAtk: PokemonInput = {
      speciesId: 381, // Latios
      level: 50,
      nature: 'modest',
      evs: { spattack: 252 },
      ivs: { spattack: 31 },
    };

    // Attacker side: SpA x1.5
    const plainAtk = calculate(latiosAtk, blisseyDef, { moveId: 94 }, DEFAULT_FIELD); // Psychic
    const soulAtk = calculate(
      { ...latiosAtk, item: 'Soul Dew' },
      blisseyDef,
      { moveId: 94 },
      DEFAULT_FIELD,
    );
    expect(Math.abs(soulAtk.max - plainAtk.max * 1.5)).toBeLessThanOrEqual(4);

    // Defender side: SpD x1.5 (damage /1.5)
    const latiosDef: PokemonInput = {
      speciesId: 381,
      level: 50,
      nature: 'bold',
      evs: { spdefense: 252 },
      ivs: { spdefense: 31 },
    };
    const plainDef = calculate(charizardSpa, latiosDef, { moveId: 53 }, DEFAULT_FIELD);
    const soulDef = calculate(
      charizardSpa,
      { ...latiosDef, item: 'Soul Dew' },
      { moveId: 53 },
      DEFAULT_FIELD,
    );
    expect(Math.abs(soulDef.max - plainDef.max / 1.5)).toBeLessThanOrEqual(4);
  });
});
