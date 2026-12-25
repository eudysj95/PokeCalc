// PokeCalc — Dataset tests: PokeMMO-accurate data layer
// Source of truth: Showdown BW2 (2013) + PokeMMO-Showdown damage calc patches.

import { searchPokemon, lookupPokemon, lookupPokemonByName, getPokemonCount, getAllPokemon } from '../data/pokemon';
import { searchMoves, lookupMove, lookupMoveByName, getMoveCount, hasStarVariant, getStarMoves } from '../data/moves';
import { searchItems, lookupItemByName, getAllItems, getItemCount } from '../data/items';
import { searchAbilities, lookupAbilityByName, getAllAbilities, getAbilityCount } from '../data/abilities';
import { MOVES_ES } from '../i18n/es';
import { getTypeEffectiveness } from '../data/types-chart';

// ─── Species ─────────────────────────────────────────────────────

describe('Species dataset', () => {
  it('has all 649 gen-5 species plus battle formes', () => {
    expect(getPokemonCount()).toBeGreaterThanOrEqual(649);
  });

  it('finds Heatran and Ferrothorn by search', () => {
    expect(searchPokemon('heatran').length).toBeGreaterThan(0);
    expect(searchPokemon('ferrothorn').length).toBeGreaterThan(0);
  });

  it('finds Heatran by exact name', () => {
    const heatran = lookupPokemonByName('Heatran');
    expect(heatran).toBeDefined();
    expect(heatran!.types).toEqual(['FIRE', 'STEEL']);
    expect(heatran!.id).toBe(485);
  });

  it('has no Fairy type anywhere (gen 5 only)', () => {
    for (const id of [3, 25, 700, 445, 485, 598]) {
      const mon = lookupPokemon(id);
      if (!mon) continue;
      expect(mon.types).not.toContain('FAIRY');
    }
  });

  it('applies PokeMMO base-stat patches (Cresselia nerf)', () => {
    const cresselia = lookupPokemonByName('Cresselia');
    expect(cresselia).toBeDefined();
    expect(cresselia!.baseStats.defense).toBe(110);
    expect(cresselia!.baseStats.spdefense).toBe(120);
  });

  it('has abilities on every species', () => {
    const garchomp = lookupPokemonByName('Garchomp');
    expect(garchomp!.abilities).toEqual(['Sand Veil', 'Rough Skin']);
  });

  it('uses PokeMMO species abilities (Pelipper and Wingull)', () => {
    expect(lookupPokemonByName('Pelipper')!.abilities).toEqual(['Keen Eye', 'Drizzle', 'Rain Dish']);
    expect(lookupPokemonByName('Wingull')!.abilities).toEqual(['Keen Eye', 'Hydration', 'Rain Dish']);
    expect(lookupAbilityByName('Drizzle')!.nameEs).toBe('Llovizna');
  });

  it('normalizes legacy ability names to modern display names', () => {
    expect(lookupPokemonByName('Butterfree')!.abilities).toEqual(['Compound Eyes', 'Tinted Lens']);
    expect(lookupPokemonByName('Pikachu')!.abilities).toEqual(['Static', 'Lightning Rod']);
  });

  it('exposes every species ability in the ability catalog', () => {
    for (const pokemon of getAllPokemon()) {
      expect(pokemon.abilities.length).toBeGreaterThan(0);
      for (const name of pokemon.abilities) {
        expect(lookupAbilityByName(name)).toBeDefined();
      }
    }
  });

  it('includes PokeMMO battle formes (Rotom-Wash)', () => {
    const rotomWash = lookupPokemonByName('Rotom-Wash');
    expect(rotomWash).toBeDefined();
    expect(rotomWash!.types).toEqual(['ELECTRIC', 'WATER']);
    expect(rotomWash!.id).toBeGreaterThanOrEqual(7000);
  });

  it('uses PokeMMO appliance names for Rotom forms', () => {
    const expected: Record<string, string> = {
      'Rotom-Heat': 'Rotom Microondas',
      'Rotom-Wash': 'Rotom Lavadora',
      'Rotom-Frost': 'Rotom Nevera',
      'Rotom-Fan': 'Rotom Ventilador',
      'Rotom-Mow': 'Rotom Podadora',
    };

    for (const [name, nameEs] of Object.entries(expected)) {
      const rotom = lookupPokemonByName(name);
      expect(rotom).toBeDefined();
      expect(rotom!.nameEs).toBe(nameEs);
    }
  });
});

// ─── Moves ───────────────────────────────────────────────────────

describe('Move dataset', () => {
  it('uses PokeMMO move powers (gen-6+ nerfs applied)', () => {
    expect(lookupMoveByName('Thunderbolt')!.basePower).toBe(90);
    expect(lookupMoveByName('Flamethrower')!.basePower).toBe(90);
    expect(lookupMoveByName('Ice Beam')!.basePower).toBe(90);
    expect(lookupMoveByName('Surf')!.basePower).toBe(90);
    expect(lookupMoveByName('Outrage')!.basePower).toBe(90);
    expect(lookupMoveByName('Meteor Mash')!.basePower).toBe(90);
    expect(lookupMoveByName('Sucker Punch')!.basePower).toBe(70);
    expect(lookupMoveByName('Knock Off')!.basePower).toBe(20);
    expect(lookupMoveByName('Hidden Power')!.basePower).toBe(60);
  });

  it('keeps unmodified gen-5 powers', () => {
    expect(lookupMoveByName('Earthquake')!.basePower).toBe(100);
    expect(lookupMoveByName('Body Slam')!.basePower).toBe(85);
  });

  it('has PokeMMO exclusive moves', () => {
    expect(lookupMoveByName('Fell Stinger')).toBeDefined();
    expect(lookupMoveByName('Flying Press')!.basePower).toBe(100);
    expect(lookupMoveByName('Mystical Fire')!.basePower).toBe(75);
    expect(lookupMoveByName('Parabolic Charge')!.basePower).toBe(65);
  });

  it('uses modern move names (renames applied)', () => {
    expect(lookupMoveByName('High Jump Kick')).toBeDefined();
    expect(lookupMoveByName('Feint Attack')).toBeDefined();
    expect(lookupMoveByName('Smelling Salts')).toBeDefined();
    expect(lookupMoveByName('Vise Grip')).toBeDefined();
    expect(getMoveCount()).toBeGreaterThan(500);
  });

  it('has star variants with 140 BP', () => {
    const star = lookupMove(85, true);
    expect(star!.isStar).toBe(true);
    expect(star!.starBasePower).toBe(140);
    const meteorMash = lookupMoveByName('Meteor Mash');
    expect(meteorMash).toBeDefined();
    expect(hasStarVariant(meteorMash!.id)).toBe(true);
    expect(getStarMoves(meteorMash!.id)[0].name).toBe('Meteor Mash ★');
  });

  it('aligns PokeMMO move stats with the client skill data', () => {
    expect(lookupMoveByName('Mist Ball')!.basePower).toBe(95);
    expect(lookupMoveByName('Heal Order')!.pp).toBe(5);
    expect(lookupMoveByName('Whirlwind')!.accuracy).toBe(101);
    expect(lookupMoveByName('Roar')!.accuracy).toBe(101);
  });

  it('describes PokeMMO Hidden Power rules (fixed 60 BP, freely chosen type, not IV-based)', () => {
    const hiddenPower = lookupMoveByName('Hidden Power')!;
    expect(hiddenPower.basePower).toBe(60);
    const description = hiddenPower.description ?? '';
    expect(description).toMatch(/60/);
    expect(description).toMatch(/freely chosen|chosen/i);
    expect(description).toMatch(/not tied to .*IV/i);
    expect(description).not.toMatch(/30 and 70/);
  });

  it('has Spanish move names', () => {
    expect(MOVES_ES['Thunderbolt']).toBe('Rayo');
    expect(MOVES_ES['Earthquake']).toBe('Terremoto');
    expect(MOVES_ES['Earthquake ★']).toBe('Terremoto');
    expect(Object.keys(MOVES_ES).length).toBeGreaterThan(500);
    expect(searchMoves('lanzallamas').length).toBeGreaterThan(0); // Flamethrower in ES
  });

  it('restricts search to a learnset', () => {
    const garchomp = lookupPokemonByName('Garchomp')!;
    const garchompLearnset = new Set(garchomp.learnset);

    // Garchomp learns Earthquake
    const eq = searchMoves('earthquake', garchompLearnset);
    expect(eq.some((m) => m.name === 'Earthquake')).toBe(true);

    // A set without Earthquake never returns it
    const restricted = searchMoves('earthquake', new Set([85]));
    expect(restricted.some((m) => m.name === 'Earthquake')).toBe(false);

    // Empty learnset → no results
    expect(searchMoves('thunder', new Set())).toHaveLength(0);

    // No restriction → full search still works
    expect(searchMoves('earthquake').some((m) => m.name === 'Earthquake')).toBe(true);
  });

  it('uses PokeMMO Spanish move names', () => {
    // PokeMMO keeps the older Gen 5 Spanish names (abbreviated in places),
    // not the modern official ones from Showdown's ES strings.
    expect(MOVES_ES['Soft-Boiled']).toBe('Amortiguador');
    expect(MOVES_ES['Swift']).toBe('Rapidez');
    expect(searchMoves('amortiguador').some((m) => m.name === 'Soft-Boiled')).toBe(true);
  });

  it('uses PokeMMO client learnsets (Milotic Calm Mind / Muddy Water)', () => {
    const milotic = lookupPokemonByName('Milotic')!;
    const calmMind = lookupMoveByName('Calm Mind')!;
    const muddyWater = lookupMoveByName('Muddy Water')!;
    expect(milotic.learnset).toContain(calmMind.id);
    expect(milotic.learnset).toContain(muddyWater.id);
    // Both are offered when searching the picker by their PokeMMO ES names
    expect(searchMoves('paz mental', new Set(milotic.learnset)).some((m) => m.name === 'Calm Mind')).toBe(true);
    expect(searchMoves('agua lodosa', new Set(milotic.learnset)).some((m) => m.name === 'Muddy Water')).toBe(true);
  });

  it('inherits pre-evolution egg moves (Ferrothorn/Leech Seed)', () => {
    // Regression: the BW2 dump lists egg moves only on the base stage, so
    // evolved forms used to lose them (Ferrothorn had zero egg entries).
    const ferrothorn = lookupPokemonByName('Ferrothorn')!;
    const leechSeed = lookupMoveByName('Leech Seed')!;
    expect(ferrothorn.learnset).toContain(leechSeed.id);

    // "Drenadoras" (ES for Leech Seed) restricted to Ferrothorn must find it
    const results = searchMoves('drenadoras', new Set(ferrothorn.learnset));
    expect(results.some((m) => m.name === 'Leech Seed')).toBe(true);
  });

  it('inherits egg moves across the whole evolution line and formes', () => {
    const dragonDance = lookupMoveByName('Dragon Dance')!;
    expect(lookupPokemonByName('Charizard')!.learnset).toContain(dragonDance.id);

    const containsAll = (superset: number[], subset: number[]) =>
      subset.every((id) => superset.includes(id));

    expect(
      containsAll(lookupPokemonByName('Venusaur')!.learnset, lookupPokemonByName('Bulbasaur')!.learnset),
    ).toBe(true);
    expect(
      containsAll(lookupPokemonByName('Charizard')!.learnset, lookupPokemonByName('Charmander')!.learnset),
    ).toBe(true);
    // Formes keep their base species line (cherrimsunshine.prevo skips Cherrim)
    expect(
      containsAll(lookupPokemonByName('Darmanitan-Zen')!.learnset, lookupPokemonByName('Darmanitan')!.learnset),
    ).toBe(true);
  });
});

// ─── Items ───────────────────────────────────────────────────────

describe('Item dataset', () => {
  it('finds items by English name', () => {
    const leftovers = lookupItemByName('Leftovers');
    expect(leftovers).toBeDefined();
    expect(leftovers!.nameEs).toBe('Restos');
  });

  it('searches items in Spanish', () => {
    const results = searchItems('restos');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].name).toBe('Leftovers');
  });

  it('has PokeMMO-added items', () => {
    expect(lookupItemByName('Assault Vest')).toBeDefined();
    expect(lookupItemByName('Punching Glove')).toBeDefined();
    expect(lookupItemByName('Clear Amulet')).toBeDefined();
    expect(lookupItemByName('Weakness Policy')).toBeDefined();
  });

  it('excludes PokeMMO-illegal Gen2 items and preserves PokeMMO items', () => {
    const illegal = [
      'Berry', 'Berserk Gene', 'Bitter Berry', 'Burnt Berry', 'Gold Berry',
      'Ice Berry', 'Mint Berry', 'Miracle Berry', 'Mystery Berry', 'Pink Bow',
      'Polkadot Bow', 'PRZ Cure Berry', 'PSN Cure Berry',
    ];
    for (const name of illegal) {
      expect(lookupItemByName(name)).toBeUndefined();
    }
    expect(lookupItemByName('Assault Vest')).toBeDefined();
    expect(lookupItemByName('Heavy-Duty Boots')).toBeDefined();
    expect(lookupItemByName('Leftovers')).toBeDefined();
  });

  it('has damage-calc items used by the engine', () => {
    for (const name of ['Choice Band', 'Choice Specs', 'Life Orb', 'Expert Belt', 'Muscle Band', 'Wise Glasses']) {
      expect(lookupItemByName(name)).toBeDefined();
    }
    expect(getItemCount()).toBeGreaterThan(200);
    expect(getAllItems().length).toBe(getItemCount());
  });
});

// ─── Type chart ──────────────────────────────────────────────────

describe('Type chart', () => {
  it('treats Ghost and Dark attacks as resisted by Steel', () => {
    expect(getTypeEffectiveness('GHOST', 'STEEL')).toBe(0.5);
    expect(getTypeEffectiveness('DARK', 'STEEL')).toBe(0.5);
  });
});

// ─── Abilities ───────────────────────────────────────────────────

describe('Ability dataset', () => {
  it('finds abilities by English name', () => {
    const sandVeil = lookupAbilityByName('Sand Veil');
    expect(sandVeil).toBeDefined();
    expect(sandVeil!.nameEs).toBe('Velo Arena');
  });

  it('searches abilities in Spanish', () => {
    const results = searchAbilities('velo arena');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].name).toBe('Sand Veil');
  });

  it('has PokeMMO-added abilities', () => {
    expect(lookupAbilityByName('Sharpness')).toBeDefined();
    expect(lookupAbilityByName('Competitive')).toBeDefined();
    expect(lookupAbilityByName('Reactive Gas')).toBeDefined();
    expect(lookupAbilityByName('Snow Plow')).toBeDefined();
    expect(lookupAbilityByName('Protean')).toBeDefined();
    expect(lookupAbilityByName('Wind Rider')).toBeDefined();
  });

  it('has correct Spanish names for PokeMMO abilities', () => {
    expect(lookupAbilityByName('Drizzle')!.nameEs).toBe('Llovizna');
    expect(lookupAbilityByName('Compound Eyes')!.nameEs).toBe('Ojo Compuesto');
    expect(lookupAbilityByName('Lightning Rod')!.nameEs).toBe('Pararrayos');
    expect(lookupAbilityByName('Sharpness')!.nameEs).toBe('Cortante');
    expect(lookupAbilityByName('Competitive')!.nameEs).toBe('Tenacidad');
    expect(lookupAbilityByName('Reactive Gas')!.nameEs).toBe('Gas Reactivo');
    expect(lookupAbilityByName('Snow Plow')!.nameEs).toBe('Quitanieves');
    expect(lookupAbilityByName('Protean')!.nameEs).toBe('Mutatipo');
    expect(lookupAbilityByName('Wind Rider')!.nameEs).toBe('Surcavientos');
  });

  it('has modern display names', () => {
    expect(lookupAbilityByName('Compound Eyes')).toBeDefined();
    expect(lookupAbilityByName('Lightning Rod')).toBeDefined();
    expect(getAbilityCount()).toBeGreaterThan(150);
    expect(getAllAbilities().length).toBe(getAbilityCount());
  });
});

// ─── Search cross-checks ─────────────────────────────────────────

describe('Search', () => {
  it('Pokemon search is case-insensitive and partial', () => {
    expect(searchPokemon('GARCHOMP').length).toBeGreaterThan(0);
    expect(searchPokemon('chom')[0].name).toBe('Garchomp');
  });

  it('lookup by unknown ids/names returns undefined', () => {
    expect(lookupPokemon(999999)).toBeUndefined();
    expect(lookupPokemonByName('MissingNo')).toBeUndefined();
    expect(lookupItemByName('Not An Item')).toBeUndefined();
    expect(lookupAbilityByName('Nope')).toBeUndefined();
  });
});
