// PokeCalc — Hidden Power variants in pokepaste import/export
// Showdown writes Hidden Power types as "Hidden Power [Ice]" (bracket) or
// "Hidden Power Ice" (older). PokeCalc/PokeMMO has one "Hidden Power" move
// (id 237) with a freely chosen type stored in MoveInput.hiddenPowerType.

import { parseSmogonPaste, parseMultiPaste } from '../import-export/parser';
import { generateSmogonPaste } from '../import-export/generator';
import { importParsedSets } from '../import-export/teamTransfer';
import type { TeamMember } from '../storage/teams';

const VIRIZION_BLOCK = [
  'Virizion @ Life Orb',
  'Ability: Justified',
  'Level: 50',
  'EVs: 4 Atk / 252 SpA / 252 Spe',
  'Hasty Nature',
  '- Giga Drain',
  '- Hidden Power [Ice]',
  '- Close Combat',
  '- Stealth Rock',
].join('\n');

describe('Hidden Power type notation in pastes', () => {
  it('resolves "Hidden Power [Ice]" to Hidden Power with the ICE type', () => {
    const parsed = parseSmogonPaste(VIRIZION_BLOCK);

    expect(parsed.errors).toEqual([]);
    expect(parsed.moves).toHaveLength(4);
    expect(parsed.moves[1]).toEqual({ moveId: 237, hiddenPowerType: 'ICE' });
  });

  it('accepts bare "Hidden Power Ice" and parenthetical "Hidden Power (Ice)"', () => {
    expect(parseSmogonPaste('Pikachu\n- Hidden Power Ice').moves[0]).toEqual({
      moveId: 237,
      hiddenPowerType: 'ICE',
    });
    expect(parseSmogonPaste('Pikachu\n- Hidden Power (Ice)').moves[0]).toEqual({
      moveId: 237,
      hiddenPowerType: 'ICE',
    });
  });

  it('keeps plain "Hidden Power" resolving without a chosen type', () => {
    const parsed = parseSmogonPaste('Pikachu\n- Hidden Power');

    expect(parsed.errors).toEqual([]);
    expect(parsed.moves[0]).toEqual({ moveId: 237 });
  });

  it('does not invent a type for unknown or illegal types', () => {
    // PokeMMO is gen 5: Fairy does not exist and Normal is not selectable.
    for (const name of ['Hidden Power [Fairy]', 'Hidden Power [Normal]']) {
      const parsed = parseSmogonPaste(`Pikachu\n- ${name}`);
      expect(parsed.errors).toContain(`Move "${name}" not found in database`);
      expect(parsed.moves[0].moveId).toBe(0);
    }
  });

  it('imports the reported pokepaste without errors and keeps HP Ice', () => {
    const text = [
      'Scolipede @ Black Sludge',
      'Ability: Speed Boost',
      'Level: 50',
      'EVs: 76 HP / 252 Atk / 180 Spe',
      'Jolly Nature',
      '- Megahorn',
      '- Aqua Tail',
      '- Rock Slide',
      '- Swords Dance',
      '',
      VIRIZION_BLOCK,
      '',
      'Excadrill @ Air Balloon',
      'Ability: Mold Breaker',
      'Level: 50',
      'EVs: 252 Atk / 4 SpD / 252 Spe',
      'Jolly Nature',
      '- Earthquake',
      '- Rock Slide',
      '- Swords Dance',
      '- Rapid Spin',
      '',
      'Jellicent @ Choice Scarf',
      'Ability: Water Absorb',
      'Level: 50',
      'EVs: 252 SpA / 4 SpD / 252 Spe',
      'Timid Nature',
      'IVs: 0 Atk',
      '- Water Spout',
      '- Shadow Ball',
      '- Ice Beam',
      '- Trick',
      '',
      'Dragonite @ Normal Gem',
      'Ability: Multiscale',
      'Level: 50',
      'EVs: 4 HP / 252 Atk / 252 Spe',
      'Adamant Nature',
      '- Dragon Claw',
      '- Extreme Speed',
      '- Fire Punch',
      '- Dragon Dance',
      '',
      'Scizor @ Choice Band',
      'Ability: Technician',
      'Level: 50',
      'EVs: 156 HP / 252 Atk / 100 Spe',
      'Adamant Nature',
      '- U-turn',
      '- Bullet Punch',
      '- Close Combat',
      '- Aerial Ace',
    ].join('\n');
    const saved: TeamMember[] = [];

    const result = importParsedSets(parseMultiPaste(text), 'Equipo', {
      createTeam: () => 7,
      saveTeamMember: (_id, _slot, member) => saved.push(member),
    });

    expect(result).toEqual({ teamId: 7, savedCount: 6, errors: [] });
    expect(saved[1].moves).toEqual([
      { moveId: 202 },
      { moveId: 237, hiddenPowerType: 'ICE' },
      { moveId: 370 },
      { moveId: 446 },
    ]);
  });
});

describe('Hidden Power type in generated pastes', () => {
  const pokemon = {
    speciesId: 640, // Virizion
    level: 50,
    nature: 'hasty' as const,
    evs: { attack: 4, spattack: 252, speed: 252 },
    ivs: {},
    item: 'Life Orb',
    ability: 'Justified',
  };

  it('writes "Hidden Power [Ice]" and round-trips the chosen type', () => {
    const generated = generateSmogonPaste({
      pokemon,
      moves: [{ moveId: 237, hiddenPowerType: 'ICE' }],
    });

    expect(generated).toContain('- Hidden Power [Ice]');
    const reparsed = parseSmogonPaste(generated);
    expect(reparsed.errors).toEqual([]);
    expect(reparsed.moves[0]).toEqual({ moveId: 237, hiddenPowerType: 'ICE' });
  });

  it('writes plain "Hidden Power" when no type was chosen', () => {
    const generated = generateSmogonPaste({ pokemon, moves: [{ moveId: 237 }] });

    expect(generated.endsWith('- Hidden Power')).toBe(true);
    expect(generated).not.toContain('Hidden Power [');
  });
});
