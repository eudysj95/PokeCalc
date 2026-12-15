// PokeCalc — Calculator state management via React Context + useReducer
// Manages attacker, defender, move, and field state for the damage calculator

import React, { createContext, useContext, useReducer, useCallback } from 'react';
import {
  PokemonInput,
  MoveInput,
  FieldState,
  DamageResult,
  DEFAULT_FIELD,
} from '../engine/types';
import { calculate } from '../engine';
import type { TeamMember } from '../storage/teams';

// ── State ──────────────────────────────────────────────────────────────────

export interface CalculatorState {
  attacker: PokemonInput;
  defender: PokemonInput;
  move: MoveInput;
  field: FieldState;
  result: DamageResult | null;
  /**
   * Moves of the team member loaded as attacker (undefined = the attacker was
   * picked manually, so the move list falls back to the species learnset).
   */
  attackerTeamMoves?: MoveInput[];
}

// Default attacker/defender — level 50, the standard for PokeMMO PvP
const defaultAttacker: PokemonInput = {
  speciesId: 0,
  level: 50,
  nature: 'hardy',
  evs: {},
  ivs: {},
};

const defaultDefender: PokemonInput = {
  speciesId: 0,
  level: 50,
  nature: 'hardy',
  evs: {},
  ivs: {},
};

const defaultMove: MoveInput = {
  moveId: 0,
};

export const INITIAL_STATE: CalculatorState = {
  attacker: defaultAttacker,
  defender: defaultDefender,
  move: defaultMove,
  field: { ...DEFAULT_FIELD },
  result: null,
};

// ── Actions ────────────────────────────────────────────────────────────────

type Action =
  | { type: 'SET_ATTACKER'; payload: Partial<PokemonInput> }
  | { type: 'SET_DEFENDER'; payload: Partial<PokemonInput> }
  | { type: 'SET_MOVE'; payload: Partial<MoveInput> }
  | { type: 'SET_FIELD'; payload: Partial<FieldState> }
  | { type: 'SET_ATTACKER_EVS'; payload: Partial<Record<string, number>> }
  | { type: 'SET_ATTACKER_IVS'; payload: Partial<Record<string, number>> }
  | { type: 'SET_DEFENDER_EVS'; payload: Partial<Record<string, number>> }
  | { type: 'SET_DEFENDER_IVS'; payload: Partial<Record<string, number>> }
  | { type: 'LOAD_TEAM_MEMBER'; payload: { side: 'attacker' | 'defender'; member: TeamMember } }
  | { type: 'CALCULATE' }
  | { type: 'RESET' };

// ── Reducer ────────────────────────────────────────────────────────────────

// Exported for unit tests (LOAD_TEAM_MEMBER semantics).
export function reducer(state: CalculatorState, action: Action): CalculatorState {
  switch (action.type) {
    case 'SET_ATTACKER': {
      // A manual species change leaves the team set behind: the move list
      // goes back to the species learnset.
      const speciesChanged =
        action.payload.speciesId !== undefined &&
        action.payload.speciesId !== state.attacker.speciesId;
      return {
        ...state,
        attacker: { ...state.attacker, ...action.payload },
        ...(speciesChanged ? { attackerTeamMoves: undefined } : {}),
      };
    }

    case 'SET_DEFENDER':
      return { ...state, defender: { ...state.defender, ...action.payload } };

    case 'SET_MOVE':
      return { ...state, move: { ...state.move, ...action.payload } };

    case 'SET_FIELD':
      return { ...state, field: { ...state.field, ...action.payload } };

    case 'SET_ATTACKER_EVS':
      return {
        ...state,
        attacker: { ...state.attacker, evs: { ...state.attacker.evs, ...action.payload } },
      };

    case 'SET_ATTACKER_IVS':
      return {
        ...state,
        attacker: { ...state.attacker, ivs: { ...state.attacker.ivs, ...action.payload } },
      };

    case 'SET_DEFENDER_EVS':
      return {
        ...state,
        defender: { ...state.defender, evs: { ...state.defender.evs, ...action.payload } },
      };

    case 'SET_DEFENDER_IVS':
      return {
        ...state,
        defender: { ...state.defender, ivs: { ...state.defender.ivs, ...action.payload } },
      };

    case 'LOAD_TEAM_MEMBER': {
      const { side, member } = action.payload;
      // Stages/status/current HP belong to the previous battle, never to a
      // freshly loaded set.
      const pokemon: PokemonInput = {
        ...member.pokemon,
        stages: undefined,
        status: undefined,
        currentHp: undefined,
      };

      if (side === 'defender') {
        return withResult({ ...state, defender: pokemon });
      }

      const teamMoves = member.moves.length > 0 ? member.moves : undefined;
      const moveInSet = teamMoves?.some((m) => m.moveId === state.move.moveId) ?? false;
      const move: MoveInput = teamMoves && !moveInSet ? { ...teamMoves[0] } : state.move;
      return withResult({ ...state, attacker: pokemon, attackerTeamMoves: teamMoves, move });
    }

    case 'CALCULATE': {
      // Only calculate if both attacker and defender have a species selected
      if (state.attacker.speciesId === 0 || state.defender.speciesId === 0 || state.move.moveId === 0) {
        return state;
      }
      const result = calculate(state.attacker, state.defender, state.move, state.field);
      return { ...state, result };
    }

    case 'RESET':
      return INITIAL_STATE;

    default:
      return state;
  }
}

/** Recompute the result for a state whose inputs may have just changed. */
function withResult(state: CalculatorState): CalculatorState {
  if (state.attacker.speciesId === 0 || state.defender.speciesId === 0 || state.move.moveId === 0) {
    return { ...state, result: null };
  }
  return { ...state, result: calculate(state.attacker, state.defender, state.move, state.field) };
}

// ── Context ────────────────────────────────────────────────────────────────

interface CalculatorContextValue {
  state: CalculatorState;
  dispatch: React.Dispatch<Action>;
}

const CalculatorContext = createContext<CalculatorContextValue | null>(null);

// ── Provider ───────────────────────────────────────────────────────────────

export function CalculatorProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, INITIAL_STATE);

  return (
    <CalculatorContext.Provider value={{ state, dispatch }}>
      {children}
    </CalculatorContext.Provider>
  );
}

// ── Hook ───────────────────────────────────────────────────────────────────

export function useCalculator(): CalculatorContextValue {
  const ctx = useContext(CalculatorContext);
  if (!ctx) {
    throw new Error('useCalculator must be used within a CalculatorProvider');
  }
  return ctx;
}

// ── Convenience dispatch helpers ───────────────────────────────────────────

export function useCalculatorActions() {
  const { state, dispatch } = useCalculator();

  const setAttacker = useCallback(
    (patch: Partial<PokemonInput>) => dispatch({ type: 'SET_ATTACKER', payload: patch }),
    [dispatch],
  );

  const setDefender = useCallback(
    (patch: Partial<PokemonInput>) => dispatch({ type: 'SET_DEFENDER', payload: patch }),
    [dispatch],
  );

  const setMove = useCallback(
    (patch: Partial<MoveInput>) => dispatch({ type: 'SET_MOVE', payload: patch }),
    [dispatch],
  );

  const setField = useCallback(
    (patch: Partial<FieldState>) => dispatch({ type: 'SET_FIELD', payload: patch }),
    [dispatch],
  );

  const setAttackerEVs = useCallback(
    (evs: Partial<Record<string, number>>) => dispatch({ type: 'SET_ATTACKER_EVS', payload: evs }),
    [dispatch],
  );

  const setAttackerIVs = useCallback(
    (ivs: Partial<Record<string, number>>) => dispatch({ type: 'SET_ATTACKER_IVS', payload: ivs }),
    [dispatch],
  );

  const setDefenderEVs = useCallback(
    (evs: Partial<Record<string, number>>) => dispatch({ type: 'SET_DEFENDER_EVS', payload: evs }),
    [dispatch],
  );

  const setDefenderIVs = useCallback(
    (ivs: Partial<Record<string, number>>) => dispatch({ type: 'SET_DEFENDER_IVS', payload: ivs }),
    [dispatch],
  );

  const loadTeamMember = useCallback(
    (side: 'attacker' | 'defender', member: TeamMember) =>
      dispatch({ type: 'LOAD_TEAM_MEMBER', payload: { side, member } }),
    [dispatch],
  );

  const doCalculate = useCallback(() => dispatch({ type: 'CALCULATE' }), [dispatch]);

  const reset = useCallback(() => dispatch({ type: 'RESET' }), [dispatch]);

  return {
    state,
    setAttacker,
    setDefender,
    setMove,
    setField,
    setAttackerEVs,
    setAttackerIVs,
    setDefenderEVs,
    setDefenderIVs,
    loadTeamMember,
    doCalculate,
    reset,
  };
}
