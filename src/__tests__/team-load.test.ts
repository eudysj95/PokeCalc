// PokeCalc — LOAD_TEAM_MEMBER reducer semantics
// Team members must replace set data wholesale, never carry battle state,
// and bind the attacker's move list to the member's registered moves.

import { reducer, INITIAL_STATE, type CalculatorState } from '../context/CalculatorContext';
import type { TeamMember } from '../storage/teams';

const member: TeamMember = {
  pokemon: {
    speciesId: 25,
    level: 50,
    nature: 'timid',
    evs: { speed: 252, spattack: 252, hp: 4 },
    ivs: { speed: 31 },
    item: 'Life Orb',
    ability: 'Static',
    // Battle-only state that must never survive a load.
    stages: { attack: 2 },
    status: 'brn',
    currentHp: 30,
  },
  moves: [{ moveId: 53 }, { moveId: 85 }, { moveId: 84 }, { moveId: 98 }],
};

/** State with both sides and a move selected so results can compute. */
function readyState(): CalculatorState {
  let s = reducer(INITIAL_STATE, { type: 'SET_ATTACKER', payload: { speciesId: 6 } });
  s = reducer(s, { type: 'SET_DEFENDER', payload: { speciesId: 4 } });
  s = reducer(s, { type: 'SET_MOVE', payload: { moveId: 1 } });
  return s;
}

describe('LOAD_TEAM_MEMBER', () => {
  it('replaces the attacker set and strips battle state', () => {
    const start = readyState();
    const s = reducer(start, { type: 'LOAD_TEAM_MEMBER', payload: { side: 'attacker', member } });

    expect(s.attacker.speciesId).toBe(25);
    expect(s.attacker.nature).toBe('timid');
    expect(s.attacker.evs).toEqual({ speed: 252, spattack: 252, hp: 4 });
    expect(s.attacker.item).toBe('Life Orb');
    expect(s.attacker.stages).toBeUndefined();
    expect(s.attacker.status).toBeUndefined();
    expect(s.attacker.currentHp).toBeUndefined();
    expect(s.result).not.toBeNull();
  });

  it('binds the move list and falls back to the first registered move', () => {
    const s = reducer(readyState(), {
      type: 'LOAD_TEAM_MEMBER',
      payload: { side: 'attacker', member },
    });

    expect(s.attackerTeamMoves).toHaveLength(4);
    // Current move (Pound, id 1) is not in the member's set → first move wins.
    expect(s.move.moveId).toBe(53);
  });

  it('keeps the current move when it belongs to the member set', () => {
    let s = reducer(readyState(), { type: 'SET_MOVE', payload: { moveId: 84 } });
    s = reducer(s, { type: 'LOAD_TEAM_MEMBER', payload: { side: 'attacker', member } });
    expect(s.move.moveId).toBe(84);
    expect(s.attackerTeamMoves).toHaveLength(4);
  });

  it('clears the team move list when the species is changed manually', () => {
    let s = reducer(readyState(), { type: 'LOAD_TEAM_MEMBER', payload: { side: 'attacker', member } });
    expect(s.attackerTeamMoves).toHaveLength(4);

    s = reducer(s, { type: 'SET_ATTACKER', payload: { speciesId: 6 } });
    expect(s.attackerTeamMoves).toBeUndefined();
  });

  it('keeps the team move list when only non-species fields change', () => {
    let s = reducer(readyState(), { type: 'LOAD_TEAM_MEMBER', payload: { side: 'attacker', member } });
    s = reducer(s, { type: 'SET_ATTACKER', payload: { level: 100 } });
    expect(s.attackerTeamMoves).toHaveLength(4);
  });

  it('loads the defender without touching the attacker team moves', () => {
    let s = reducer(readyState(), { type: 'LOAD_TEAM_MEMBER', payload: { side: 'attacker', member } });
    s = reducer(s, { type: 'LOAD_TEAM_MEMBER', payload: { side: 'defender', member } });

    expect(s.defender.speciesId).toBe(25);
    expect(s.defender.stages).toBeUndefined();
    expect(s.attackerTeamMoves).toHaveLength(4);
    expect(s.result).not.toBeNull();
  });
});
