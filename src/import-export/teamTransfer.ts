// PokeCalc — Team paste import/export helpers
// Turns parsed paste sets into saved team members and generates a paste from
// an existing saved team.

import type { ParsedSet } from './parser';
import { generateSmogonPaste } from './generator';
import type { Team, TeamMember } from '../storage/teams';
import { UI } from '../i18n/es';

const MAX_IMPORTED_MEMBERS = 6;
const MAX_MEMBER_MOVES = 4;

export interface TeamStorage {
  createTeam: (name: string) => number;
  saveTeamMember: (teamId: number, slot: number, member: TeamMember) => void;
}

export interface ImportSetsResult {
  teamId: number | null;
  savedCount: number;
  errors: string[];
}

/** Translate parser error strings for display in the import dialog. */
function localizeParserError(error: string): string {
  let match = error.match(/^Species "(.+)" not found exactly, using "(.+)"$/);
  if (match) {
    return UI.teams.importSpeciesApprox
      .replace('{name}', match[1])
      .replace('{found}', match[2]);
  }
  match = error.match(/^Species "(.+)" not found in database$/);
  if (match) {
    return UI.teams.importSpeciesNotFound.replace('{name}', match[1]);
  }
  match = error.match(/^Move "(.+)" not found in database$/);
  if (match) {
    return UI.teams.importMoveNotFound.replace('{name}', match[1]);
  }
  if (error === 'No species name found in paste') {
    return UI.teams.importSpeciesMissing;
  }
  return error;
}

function formatBlockError(error: string, blockNumber: number): string {
  return UI.teams.importBlockError
    .replace('{n}', String(blockNumber))
    .replace('{error}', localizeParserError(error));
}

/**
 * Save parsed sets into a new team using the supplied storage helpers.
 * Only sets whose species resolved are saved (up to 6); unresolved moves are
 * omitted from the saved member. Parser errors are reported per block.
 */
export function importParsedSets(
  sets: ParsedSet[],
  teamName: string,
  storage: TeamStorage,
): ImportSetsResult {
  if (sets.length === 0) {
    return {
      teamId: null,
      savedCount: 0,
      errors: [UI.teams.importNoPokemon],
    };
  }

  const errors: string[] = [];
  const resolved: ParsedSet[] = [];

  sets.forEach((set, index) => {
    if (set.pokemon.speciesId > 0) {
      resolved.push(set);
    }
    for (const error of set.errors) {
      errors.push(formatBlockError(error, index + 1));
    }
  });

  if (resolved.length === 0) {
    return {
      teamId: null,
      savedCount: 0,
      errors: errors.length > 0 ? errors : [UI.teams.importNoPokemon],
    };
  }

  const name = teamName.trim() || UI.teams.myTeam;
  const teamId = storage.createTeam(name);
  const toSave = resolved.slice(0, MAX_IMPORTED_MEMBERS);

  toSave.forEach((set, index) => {
    const member: TeamMember = {
      pokemon: set.pokemon,
      moves: set.moves.filter((move) => move.moveId > 0).slice(0, MAX_MEMBER_MOVES),
    };
    storage.saveTeamMember(teamId, index + 1, member);
  });

  return {
    teamId,
    savedCount: toSave.length,
    errors,
  };
}

/** Build a Smogon paste from a saved team's occupied slots. */
export function buildTeamPaste(team: Team): string {
  const members = team.members.filter((member): member is TeamMember => member !== null);
  if (members.length === 0) return '';
  return members
    .map((member) =>
      generateSmogonPaste({ pokemon: member.pokemon, moves: member.moves }),
    )
    .join('\n\n');
}
