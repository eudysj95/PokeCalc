// PokeCalc — PokePaste/Showdown parser tolerance
// Covers real PokePaste headers (nicknames, gender, metadata lines) without
// changing the documented format behavior pinned in import-export.test.ts.

import { parseSmogonPaste } from '../import-export/parser';

describe('PokePaste parser tolerance', () => {
  it('parses "Nickname (Species) (M) @ Item" headers', () => {
    const parsed = parseSmogonPaste(
      [
        'Chompy (Garchomp) (M) @ Choice Band',
        'Ability: Rough Skin',
        'Level: 50',
        'EVs: 252 Atk / 4 SpD / 252 Spe',
        'Jolly Nature',
        '- Earthquake',
      ].join('\n'),
    );

    expect(parsed.errors).toHaveLength(0);
    expect(parsed.pokemon.speciesId).toBe(445);
    expect(parsed.pokemon.item).toBe('Choice Band');
    expect(parsed.pokemon.ability).toBe('Rough Skin');
    expect(parsed.pokemon.level).toBe(50);
  });

  it('parses a species header with gender marker and item', () => {
    const parsed = parseSmogonPaste(
      [
        'Garchomp (F) @ Choice Scarf',
        'Ability: Rough Skin',
        '- Earthquake',
      ].join('\n'),
    );

    expect(parsed.errors).toHaveLength(0);
    expect(parsed.pokemon.speciesId).toBe(445);
    expect(parsed.pokemon.item).toBe('Choice Scarf');
  });

  it('parses a nickname header without item', () => {
    const parsed = parseSmogonPaste(
      [
        'Chompy (Garchomp)',
        'Ability: Rough Skin',
        'Jolly Nature',
      ].join('\n'),
    );

    expect(parsed.errors).toHaveLength(0);
    expect(parsed.pokemon.speciesId).toBe(445);
    expect(parsed.pokemon.item).toBeUndefined();
  });

  it('ignores PokePaste metadata and non-move lines', () => {
    const parsed = parseSmogonPaste(
      [
        'Garchomp (M) @ Choice Band',
        'Ability: Rough Skin',
        'Level: 50',
        'Shiny: Yes',
        'Happiness: 255',
        'Gigantamax: No',
        'Dynamax Level: 10',
        'Tera Type: Ground',
        'EVs: 252 Atk / 252 Spe',
        'Jolly Nature',
        'IVs: 0 SpA',
        'Some ignored note',
        '- Earthquake',
        '- Outrage',
      ].join('\n'),
    );

    expect(parsed.errors).toHaveLength(0);
    expect(parsed.pokemon.speciesId).toBe(445);
    expect(parsed.pokemon.item).toBe('Choice Band');
    expect(parsed.pokemon.level).toBe(50);
    expect(parsed.pokemon.nature).toBe('jolly');
    expect(parsed.pokemon.evs).toEqual({ attack: 252, speed: 252 });
    expect(parsed.pokemon.ivs).toEqual({ spattack: 0 });
    expect(parsed.moves).toHaveLength(2);
  });

  it('handles absent EV/IV/Level lines', () => {
    const parsed = parseSmogonPaste(
      [
        'Pikachu @ Light Ball',
        'Ability: Static',
        'Timid Nature',
        '- Thunderbolt',
      ].join('\n'),
    );

    expect(parsed.errors).toHaveLength(0);
    expect(parsed.pokemon.speciesId).toBe(25);
    expect(parsed.pokemon.level).toBe(100);
    expect(parsed.pokemon.evs).toEqual({});
    expect(parsed.pokemon.ivs).toEqual({});
    expect(parsed.moves).toHaveLength(1);
  });

  it('accepts an explicit Level: 100 line', () => {
    const parsed = parseSmogonPaste(
      [
        'Pikachu',
        'Level: 100',
        'Timid Nature',
        '- Thunderbolt',
      ].join('\n'),
    );

    expect(parsed.errors).toHaveLength(0);
    expect(parsed.pokemon.level).toBe(100);
  });
});
