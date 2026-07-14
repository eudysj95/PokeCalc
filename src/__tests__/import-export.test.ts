// PokeCalc — Import/Export round-trip test
// Verifies: parse → generate → parse produces equivalent data

import { parseSmogonPaste, parseMultiPaste } from '../import-export/parser';
import { generateSmogonPaste } from '../import-export/generator';
import { lookupPokemon } from '../data/pokemon';
import { lookupMove } from '../data/moves';

// ─── Round-trip: parse → generate → parse ──────────────────────

describe('Smogon paste round-trip', () => {
  it('parses a standard Smogon paste and regenerates equivalent data', () => {
    const paste = [
      'Garchomp @ Choice Band',
      'Ability: Rough Skin',
      'Level: 50',
      'EVs: 252 Atk / 4 SpD / 252 Spe',
      'Jolly Nature',
      '- Earthquake',
      '- Outrage',
      '- Rock Slide',
      '- Dragon Claw',
    ].join('\n');

    // Step 1: Parse
    const parsed1 = parseSmogonPaste(paste);
    expect(parsed1.errors).toHaveLength(0);
    expect(parsed1.pokemon.speciesId).toBeGreaterThan(0);
    expect(parsed1.pokemon.item).toBe('Choice Band');
    expect(parsed1.pokemon.ability).toBe('Rough Skin');
    expect(parsed1.pokemon.level).toBe(50);
    expect(parsed1.pokemon.nature).toBe('jolly');
    expect(parsed1.pokemon.evs).toEqual({
      attack: 252,
      spdefense: 4,
      speed: 252,
    });
    expect(parsed1.moves).toHaveLength(4);
    expect(parsed1.moves[0].moveId).toBeGreaterThan(0);

    // Step 2: Generate
    const generated = generateSmogonPaste({
      pokemon: parsed1.pokemon,
      moves: parsed1.moves,
    });

    // Step 3: Parse again
    const parsed2 = parseSmogonPaste(generated);
    expect(parsed2.errors).toHaveLength(0);

    // Verify equivalence
    expect(parsed2.pokemon.speciesId).toBe(parsed1.pokemon.speciesId);
    expect(parsed2.pokemon.level).toBe(parsed1.pokemon.level);
    expect(parsed2.pokemon.nature).toBe(parsed1.pokemon.nature);
    expect(parsed2.pokemon.item).toBe(parsed1.pokemon.item);
    expect(parsed2.pokemon.ability).toBe(parsed1.pokemon.ability);

    // EVs may have different keys but same values
    expect(parsed2.pokemon.evs.attack).toBe(252);
    expect(parsed2.pokemon.evs.spdefense).toBe(4);
    expect(parsed2.pokemon.evs.speed).toBe(252);

    // Moves
    expect(parsed2.moves).toHaveLength(parsed1.moves.length);
    for (let i = 0; i < parsed1.moves.length; i++) {
      expect(parsed2.moves[i].moveId).toBe(parsed1.moves[i].moveId);
      expect(parsed2.moves[i].isStar).toBe(parsed1.moves[i].isStar);
    }
  });

  it('round-trips a set with no item', () => {
    const paste = [
      'Pikachu',
      'Ability: Static',
      'Level: 100',
      'EVs: 252 SpA / 252 Spe',
      'Timid Nature',
      '- Thunderbolt',
      '- Surf',
      '- Thunder',
      '- Thunder Shock',
    ].join('\n');

    const parsed1 = parseSmogonPaste(paste);
    expect(parsed1.errors).toHaveLength(0);
    expect(parsed1.pokemon.item).toBeUndefined();

    const generated = generateSmogonPaste({
      pokemon: parsed1.pokemon,
      moves: parsed1.moves,
    });

    const parsed2 = parseSmogonPaste(generated);
    expect(parsed2.errors).toHaveLength(0);
    expect(parsed2.pokemon.speciesId).toBe(parsed1.pokemon.speciesId);
    expect(parsed2.pokemon.item).toBeUndefined();
    expect(parsed2.moves).toHaveLength(parsed1.moves.length);
  });

  it('round-trips a set with IVs', () => {
    const paste = [
      'Garchomp @ Choice Band',
      'Ability: Rough Skin',
      'Level: 50',
      'EVs: 252 Atk / 4 SpD / 252 Spe',
      'Jolly Nature',
      'IVs: 0 Atk / 31 SpA',
      '- Earthquake',
      '- Outrage',
    ].join('\n');

    const parsed1 = parseSmogonPaste(paste);
    expect(parsed1.errors).toHaveLength(0);
    expect(parsed1.pokemon.ivs.attack).toBe(0);
    expect(parsed1.pokemon.ivs.spattack).toBe(31);

    const generated = generateSmogonPaste({
      pokemon: parsed1.pokemon,
      moves: parsed1.moves,
    });

    const parsed2 = parseSmogonPaste(generated);
    expect(parsed2.errors).toHaveLength(0);
    expect(parsed2.pokemon.ivs.attack).toBe(0);
    expect(parsed2.pokemon.ivs.spattack).toBe(31);
  });

  it('round-trips a set with a star move', () => {
    const paste = [
      'Pikachu @ Light Ball',
      'Ability: Static',
      'Level: 50',
      'EVs: 252 SpA / 252 Spe',
      'Timid Nature',
      '- Thunderbolt ★',
      '- Surf',
    ].join('\n');

    const parsed1 = parseSmogonPaste(paste);
    expect(parsed1.errors).toHaveLength(0);
    expect(parsed1.moves[0].isStar).toBe(true);

    const generated = generateSmogonPaste({
      pokemon: parsed1.pokemon,
      moves: parsed1.moves,
    });

    const parsed2 = parseSmogonPaste(generated);
    expect(parsed2.errors).toHaveLength(0);
    expect(parsed2.moves[0].isStar).toBe(true);
  });

  it('round-trips a set with a nature that affects stats', () => {
    const paste = [
      'Machamp @ Choice Band',
      'Ability: Guts',
      'Level: 50',
      'EVs: 252 Atk / 4 SpD / 252 Spe',
      'Adamant Nature',
      '- Close Combat',
      '- Low Kick',
      '- Rock Slide',
      '- Karate Chop',
    ].join('\n');

    const parsed1 = parseSmogonPaste(paste);
    expect(parsed1.errors).toHaveLength(0);
    expect(parsed1.pokemon.nature).toBe('adamant');

    const generated = generateSmogonPaste({
      pokemon: parsed1.pokemon,
      moves: parsed1.moves,
    });

    const parsed2 = parseSmogonPaste(generated);
    expect(parsed2.pokemon.nature).toBe('adamant');
  });

  it('round-trips a set with minimal EVs', () => {
    const paste = [
      'Blastoise @ Leftovers',
      'Ability: Torrent',
      'EVs: 252 HP / 252 Def',
      'Bold Nature',
      '- Surf',
      '- Ice Beam',
    ].join('\n');

    const parsed1 = parseSmogonPaste(paste);
    expect(parsed1.errors).toHaveLength(0);
    expect(parsed1.pokemon.evs.hp).toBe(252);
    expect(parsed1.pokemon.evs.defense).toBe(252);
    expect(parsed1.pokemon.evs.attack).toBeUndefined();

    const generated = generateSmogonPaste({
      pokemon: parsed1.pokemon,
      moves: parsed1.moves,
    });

    const parsed2 = parseSmogonPaste(generated);
    expect(parsed2.pokemon.evs.hp).toBe(252);
    expect(parsed2.pokemon.evs.defense).toBe(252);
  });
});

// ─── Multi-paste parsing ───────────────────────────────────────

describe('Multi-paste parsing', () => {
  it('parses two Pokemon separated by blank line', () => {
    const text = [
      'Garchomp @ Choice Band',
      'EVs: 252 Atk / 252 Spe',
      'Jolly Nature',
      '- Earthquake',
      '',
      'Pikachu @ Light Ball',
      'EVs: 252 SpA / 252 Spe',
      'Timid Nature',
      '- Thunderbolt',
    ].join('\n');

    const sets = parseMultiPaste(text);
    expect(sets).toHaveLength(2);
    expect(sets[0].pokemon.speciesId).toBeGreaterThan(0);
    expect(sets[1].pokemon.speciesId).toBeGreaterThan(0);
    expect(sets[0].moves[0].moveId).toBeGreaterThan(0);
    expect(sets[1].moves[0].moveId).toBeGreaterThan(0);
  });
});

// ─── Edge cases ────────────────────────────────────────────────

describe('Parser edge cases', () => {
  it('handles empty paste', () => {
    const parsed = parseSmogonPaste('');
    expect(parsed.errors.length).toBeGreaterThan(0);
  });

  it('handles paste with only species', () => {
    const parsed = parseSmogonPaste('Pikachu');
    expect(parsed.pokemon.speciesId).toBe(25);
    expect(parsed.moves).toHaveLength(0);
  });

  it('handles case-insensitive species lookup', () => {
    const parsed = parseSmogonPaste('pikachu\n- Thunderbolt');
    expect(parsed.pokemon.speciesId).toBe(25);
  });

  it('handles nature without "Nature" suffix', () => {
    const parsed = parseSmogonPaste('Pikachu\nAdamant');
    expect(parsed.pokemon.nature).toBe('adamant');
  });

  it('defaults to level 100 when no level specified', () => {
    const parsed = parseSmogonPaste('Pikachu');
    expect(parsed.pokemon.level).toBe(100);
  });

  it('reports error for unknown species', () => {
    const parsed = parseSmogonPaste('NonexistentPokemon');
    expect(parsed.errors.length).toBeGreaterThan(0);
  });

  it('reports error for unknown move', () => {
    const parsed = parseSmogonPaste('Pikachu\n- FakeMoveThatDoesNotExist');
    expect(parsed.errors.length).toBeGreaterThan(0);
  });

  it('handles star move notation with parenthetical', () => {
    const parsed = parseSmogonPaste('Pikachu\n- Thunderbolt (star)');
    expect(parsed.moves[0].isStar).toBe(true);
  });
});

// ─── Generator output format ──────────────────────────────────

describe('Generator output format', () => {
  it('generates valid Smogon format with all fields', () => {
    const pokemon = {
      speciesId: 445, // Garchomp
      level: 50,
      nature: 'adamant' as const,
      evs: { attack: 252, speed: 252, spdefense: 4 },
      ivs: {},
      item: 'Choice Band',
      ability: 'Rough Skin',
    };

    const moves = [
      { moveId: 89 },  // Earthquake
      { moveId: 156 }, // Outrage
    ];

    const output = generateSmogonPaste({ pokemon, moves });

    expect(output).toContain('Garchomp @ Choice Band');
    expect(output).toContain('Ability: Rough Skin');
    expect(output).toContain('Level: 50');
    expect(output).toContain('EVs:');
    expect(output).toContain('Adamant Nature');
    expect(output).toContain('- ');
  });

  it('omits Level line when level is 100', () => {
    const output = generateSmogonPaste({
      pokemon: {
        speciesId: 25,
        level: 100,
        nature: 'hardy',
        evs: { attack: 252 },
        ivs: {},
      },
      moves: [{ moveId: 85 }],
    });

    expect(output).not.toContain('Level:');
  });

  it('omits EVs line when no EVs set', () => {
    const output = generateSmogonPaste({
      pokemon: {
        speciesId: 25,
        level: 100,
        nature: 'hardy',
        evs: {},
        ivs: {},
      },
      moves: [],
    });

    expect(output).not.toContain('EVs:');
  });

  it('omits IVs line when all are 31', () => {
    const output = generateSmogonPaste({
      pokemon: {
        speciesId: 25,
        level: 100,
        nature: 'hardy',
        evs: {},
        ivs: { hp: 31, attack: 31, defense: 31, spattack: 31, spdefense: 31, speed: 31 },
      },
      moves: [],
    });

    expect(output).not.toContain('IVs:');
  });

  it('includes IVs line when some are non-default', () => {
    const output = generateSmogonPaste({
      pokemon: {
        speciesId: 25,
        level: 100,
        nature: 'hardy',
        evs: {},
        ivs: { attack: 0 },
      },
      moves: [],
    });

    expect(output).toContain('IVs:');
    expect(output).toContain('0 Atk');
  });
});
