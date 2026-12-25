// PokeCalc — Team import/export helpers
// Import parsed sets into a saved team through the storage helpers and build
// an exportable Smogon paste from a saved team.

import { parseMultiPaste, parseSmogonPaste } from '../import-export/parser';
import { generateSmogonPaste } from '../import-export/generator';
import { buildTeamPaste, importParsedSets } from '../import-export/teamTransfer';
import type { Team, TeamMember } from '../storage/teams';

interface FakeStorage {
  createdNames: string[];
  saved: { teamId: number; slot: number; member: TeamMember }[];
  createTeam: (name: string) => number;
  saveTeamMember: (teamId: number, slot: number, member: TeamMember) => void;
}

function makeStorage(teamId = 42): FakeStorage {
  const createdNames: string[] = [];
  const saved: { teamId: number; slot: number; member: TeamMember }[] = [];
  return {
    createdNames,
    saved,
    createTeam: (name) => {
      createdNames.push(name);
      return teamId;
    },
    saveTeamMember: (id, slot, member) => {
      saved.push({ teamId: id, slot, member });
    },
  };
}

describe('importParsedSets', () => {
  it('saves resolved members from a real multi-paste into a new team', () => {
    const text = [
      'Chompy (Garchomp) (M) @ Choice Band',
      'Ability: Rough Skin',
      'EVs: 252 Atk / 252 Spe',
      'Jolly Nature',
      '- Earthquake',
      '',
      'Pikachu @ Light Ball',
      'Ability: Static',
      'Timid Nature',
      '- Thunderbolt',
      '- Surf',
    ].join('\n');
    const storage = makeStorage();

    const result = importParsedSets(parseMultiPaste(text), 'Equipo PvP', storage);

    expect(result).toEqual({ teamId: 42, savedCount: 2, errors: [] });
    expect(storage.createdNames).toEqual(['Equipo PvP']);
    expect(storage.saved.map((s) => s.slot)).toEqual([1, 2]);
    expect(storage.saved[0].member.pokemon.speciesId).toBe(445);
    expect(storage.saved[0].member.pokemon.item).toBe('Choice Band');
    expect(storage.saved[0].member.moves).toHaveLength(1);
    expect(storage.saved[1].member.pokemon.speciesId).toBe(25);
    expect(storage.saved[1].member.moves).toHaveLength(2);
    expect(storage.saved[1].member.moves.every((m) => m.moveId > 0)).toBe(true);
  });

  it('uses "Mi equipo" when the team name is empty', () => {
    const storage = makeStorage();

    importParsedSets([parseSmogonPaste('Pikachu')], '   ', storage);

    expect(storage.createdNames).toEqual(['Mi equipo']);
  });

  it('reports unresolved moves but still saves the member with resolved moves', () => {
    const storage = makeStorage();
    const set = parseSmogonPaste(
      [
        'Pikachu @ Light Ball',
        'Timid Nature',
        '- Thunderbolt',
        '- FakeMoveThatDoesNotExist',
        '- Surf',
      ].join('\n'),
    );

    const result = importParsedSets([set], 'Equipo', storage);

    expect(result.savedCount).toBe(1);
    expect(result.errors).toEqual([
      'Bloque 1: Movimiento "FakeMoveThatDoesNotExist" no encontrado',
    ]);
    expect(storage.saved[0].member.moves).toHaveLength(2);
    expect(storage.saved[0].member.moves.every((m) => m.moveId > 0)).toBe(true);
  });

  it('reports per-block errors and still saves valid blocks', () => {
    const text = [
      'Pikachu @ Light Ball',
      'Timid Nature',
      '- Thunderbolt',
      '',
      'NonexistentPokemon',
      'Ability: None',
    ].join('\n');
    const storage = makeStorage();

    const result = importParsedSets(parseMultiPaste(text), 'Equipo', storage);

    expect(result.savedCount).toBe(1);
    expect(result.teamId).toBe(42);
    expect(result.errors).toEqual([
      'Bloque 2: No se encontró el Pokémon "NonexistentPokemon"',
    ]);
    expect(storage.saved).toHaveLength(1);
    expect(storage.saved[0].slot).toBe(1);
    expect(storage.saved[0].member.pokemon.speciesId).toBe(25);
  });

  it('saves nothing when no block resolves to a species', () => {
    const storage = makeStorage();

    const result = importParsedSets(
      [parseSmogonPaste('NonexistentPokemon')],
      'Equipo',
      storage,
    );

    expect(result).toEqual({
      teamId: null,
      savedCount: 0,
      errors: ['Bloque 1: No se encontró el Pokémon "NonexistentPokemon"'],
    });
    expect(storage.createdNames).toEqual([]);
    expect(storage.saved).toEqual([]);
  });

  it('reports an error and saves nothing for empty input', () => {
    const storage = makeStorage();

    const result = importParsedSets([], 'Equipo', storage);

    expect(result).toEqual({
      teamId: null,
      savedCount: 0,
      errors: ['No se encontró ningún Pokémon en el pokepaste'],
    });
    expect(storage.createdNames).toEqual([]);
    expect(storage.saved).toEqual([]);
  });

  it('saves at most 6 resolved members into slots 1..6', () => {
    const storage = makeStorage();
    const sets = Array.from({ length: 7 }, () => parseSmogonPaste('Pikachu'));

    const result = importParsedSets(sets, 'Equipo', storage);

    expect(result).toEqual({ teamId: 42, savedCount: 6, errors: [] });
    expect(storage.saved.map((s) => s.slot)).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('buildTeamPaste', () => {
  const member1: TeamMember = {
    pokemon: {
      speciesId: 445,
      level: 50,
      nature: 'jolly',
      evs: { attack: 252, speed: 252 },
      ivs: {},
      item: 'Choice Band',
      ability: 'Rough Skin',
    },
    moves: [{ moveId: 89 }],
  };
  const member2: TeamMember = {
    pokemon: {
      speciesId: 25,
      level: 100,
      nature: 'timid',
      evs: { spattack: 252, speed: 252 },
      ivs: {},
      item: 'Light Ball',
      ability: 'Static',
    },
    moves: [{ moveId: 85 }, { moveId: 58 }],
  };

  it('generates one paste block per occupied slot, blank-line separated', () => {
    const team: Team = {
      id: 1,
      name: 'Equipo',
      members: [member1, null, member2, null, null, null],
      createdAt: '2025-01-01 00:00:00',
      updatedAt: '2025-01-01 00:00:00',
    };

    const paste = buildTeamPaste(team);

    expect(paste).toBe(
      [
        generateSmogonPaste({ pokemon: member1.pokemon, moves: member1.moves }),
        generateSmogonPaste({ pokemon: member2.pokemon, moves: member2.moves }),
      ].join('\n\n'),
    );
    expect(paste).toContain('Garchomp @ Choice Band');
    expect(paste).toContain('Pikachu @ Light Ball');
  });

  it('returns an empty string for a team with no members', () => {
    const team: Team = {
      id: 2,
      name: 'Vacío',
      members: [null, null, null, null, null, null],
      createdAt: '2025-01-01 00:00:00',
      updatedAt: '2025-01-01 00:00:00',
    };

    expect(buildTeamPaste(team)).toBe('');
  });

  it('round-trips exported team paste through parseMultiPaste', () => {
    const team: Team = {
      id: 3,
      name: 'Equipo',
      members: [member1, member2, null, null, null, null],
      createdAt: '2025-01-01 00:00:00',
      updatedAt: '2025-01-01 00:00:00',
    };

    const parsed = parseMultiPaste(buildTeamPaste(team));

    expect(parsed).toHaveLength(2);
    expect(parsed[0].pokemon.speciesId).toBe(445);
    expect(parsed[0].errors).toHaveLength(0);
    expect(parsed[1].pokemon.speciesId).toBe(25);
    expect(parsed[1].errors).toHaveLength(0);
  });
});
