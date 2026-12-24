// PokeCalc — Calculator panel
// Reusable calculator form (attacker, move, result, defender) shared by the
// Calculator tab and the Android floating overlay. Assumes it is rendered
// inside a CalculatorProvider.

import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { View, ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useCalculatorActions } from '../context/CalculatorContext';
import {
  PokemonData,
  PokemonInput,
  NatureName,
  StatName,
  TYPE_NAMES,
  TypeName,
  Weather,
} from '../engine/types';
import { lookupPokemon } from '../data/pokemon';
import { lookupMove } from '../data/moves';
import { calcStat } from '../engine/formulas';
import { calculate } from '../engine';
import PokemonSelector from './PokemonSelector';
import MovePicker from './MovePicker';
import StatInputs from './StatInputs';
import DamageResultDisplay from './DamageResult';
import TeamPickerModal from './teams/TeamPickerModal';
import TeamSwitcherModal from './teams/TeamSwitcherModal';
import TeamIconRow from './teams/TeamIconRow';
import { useActiveTeam } from './teams/useActiveTeam';
import { trMove, trType, UI } from '../i18n/es';
import { useIsOverlay } from '../overlay/OverlayContext';
import { useOverlayRepaint } from '../overlay/useOverlayRepaint';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

// Hidden Power can be any type except Normal (PokeMMO: chosen freely, 60 BP)
const HIDDEN_POWER_TYPES: TypeName[] = TYPE_NAMES.filter((t) => t !== 'NORMAL');

const WEATHER_OPTIONS: { key: string; label: string }[] = [
  { key: 'none', label: UI.field.none },
  { key: 'rain', label: UI.field.rain },
  { key: 'sun', label: UI.field.sun },
  { key: 'sand', label: UI.field.sand },
  { key: 'hail', label: UI.field.hail },
  { key: 'snow', label: UI.field.snow },
];

interface ChipRowProps {
  options: { key: string; label: string }[];
  isActive: (key: string) => boolean;
  onPress: (key: string) => void;
  colors: (typeof Colors)['light'];
}

/**
 * Horizontal chip selector shared by field and Hidden Power rows.
 * Active text uses the palette background: in dark mode tint is #fff, so a
 * hardcoded white label would be invisible on the active chip.
 */
function ChipRow({ options, isActive, onPress, colors }: ChipRowProps) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      {options.map((opt) => {
        const active = isActive(opt.key);
        return (
          <View
            key={opt.key}
            style={[
              styles.chip,
              {
                backgroundColor: active ? colors.tint : 'transparent',
                borderColor: active ? colors.tint : colors.tabIconDefault + '40',
              },
            ]}
          >
            <Text
              style={[styles.chipText, { color: active ? colors.background : colors.text }]}
              onPress={() => onPress(opt.key)}
            >
              {opt.label}
            </Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

interface CalculatorPanelProps {
  /** Called when the user selects a Pokemon or move and inputs change. */
  onSelectionChange?: () => void;
}

/**
 * Self-contained calculator form. Renders inside a ScrollView so it works
 * both full-screen (Calculator tab) and inside the floating overlay window.
 *
 * Memoized: the overlay resizes through the parent renderer, which re-renders
 * on every drag frame — without memo that would reconcile this whole tree on
 * top of the game for each frame.
 */
function CalculatorPanel({ onSelectionChange }: CalculatorPanelProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const isOverlay = useIsOverlay();
  useOverlayRepaint();
  const {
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
  } = useCalculatorActions();

  // The defender keeps the full member-list picker; the attacker side loads
  // members from the icon row and only needs the short team switcher.
  const [defenderPickerOpen, setDefenderPickerOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const { teams, activeTeam, selectTeam } = useActiveTeam();

  // Recalculate whenever inputs change
  useEffect(() => {
    if (state.attacker.speciesId > 0 && state.defender.speciesId > 0 && state.move.moveId > 0) {
      doCalculate();
      onSelectionChange?.();
    }
  }, [
    state.attacker.speciesId,
    state.attacker.level,
    state.attacker.nature,
    state.attacker.evs,
    state.attacker.ivs,
    state.attacker.item,
    state.attacker.ability,
    state.attacker.stages,
    state.attacker.status,
    state.attacker.currentHp,
    state.defender.speciesId,
    state.defender.level,
    state.defender.nature,
    state.defender.evs,
    state.defender.ivs,
    state.defender.item,
    state.defender.ability,
    state.defender.stages,
    state.defender.status,
    state.defender.currentHp,
    state.move.moveId,
    state.move.isStar,
    state.move.hiddenPowerType,
    state.field,
    doCalculate,
    onSelectionChange,
  ]);

  // Reference damage lines for the defender's spread extremes:
  // - "Full def. física": 252 HP + 252 Def, 31 IVs, Bold nature → minimum
  //   damage against a physically defensive wall.
  // - "Full def. especial": 252 HP + 252 SpD, 31 IVs, Calm nature → minimum
  //   damage against a specially defensive wall.
  // - "Sin defensa": no defensive investment (the typical offensive attacker
  //   spread), 31 IVs and a neutral nature → maximum damage.
  // A physical wall leaves SpD uninvested and vice versa, so showing both
  // lets you compare regardless of the move's category.
  const scenarios = useMemo(() => {
    if (
      state.attacker.speciesId <= 0 ||
      state.defender.speciesId <= 0 ||
      state.move.moveId <= 0
    ) {
      return [];
    }
    const moveData = lookupMove(state.move.moveId, state.move.isStar);
    if (!moveData || moveData.category === 'status') return [];
    const maxIvs: Partial<Record<StatName, number>> = {
      hp: 31,
      attack: 31,
      defense: 31,
      spattack: 31,
      spdefense: 31,
      speed: 31,
    };
    const physDefender: PokemonInput = {
      ...state.defender,
      ivs: maxIvs,
      evs: { hp: 252, defense: 252 },
      nature: 'bold',
      currentHp: undefined,
    };
    const specDefender: PokemonInput = {
      ...state.defender,
      ivs: maxIvs,
      evs: { hp: 252, spdefense: 252 },
      nature: 'calm',
      currentHp: undefined,
    };
    const noDefenseDefender: PokemonInput = {
      ...state.defender,
      ivs: maxIvs,
      evs: {},
      nature: 'hardy',
      currentHp: undefined,
    };
    return [
      {
        key: 'phys',
        label: UI.result.scenarioMaxPhysDef,
        result: calculate(state.attacker, physDefender, state.move, state.field),
      },
      {
        key: 'spec',
        label: UI.result.scenarioMaxSpecDef,
        result: calculate(state.attacker, specDefender, state.move, state.field),
      },
      {
        key: 'none',
        label: UI.result.scenarioNoDef,
        result: calculate(state.attacker, noDefenseDefender, state.move, state.field),
      },
    ];
  }, [state.attacker, state.defender, state.move, state.field]);

  const handleAttackerPokemonSelect = useCallback(
    (pokemon: PokemonData) =>
      // Ability belongs to the species: default to its first ability so the
      // engine never keeps the previous Pokemon's ability.
      setAttacker({ speciesId: pokemon.id, ability: pokemon.abilities[0] ?? '' }),
    [setAttacker],
  );

  const handleDefenderPokemonSelect = useCallback(
    (pokemon: PokemonData) =>
      setDefender({ speciesId: pokemon.id, ability: pokemon.abilities[0] ?? '' }),
    [setDefender],
  );

  const handleMoveSelect = useCallback(
    (move: { id: number }, isStar: boolean) => setMove({ moveId: move.id, isStar }),
    [setMove],
  );

  const handleAttackerNatureChange = useCallback(
    (nature: NatureName) => setAttacker({ nature }),
    [setAttacker],
  );

  const handleDefenderNatureChange = useCallback(
    (nature: NatureName) => setDefender({ nature }),
    [setDefender],
  );

  const handleAttackerEVChange = useCallback(
    (stat: StatName, value: number) => setAttackerEVs({ [stat]: value }),
    [setAttackerEVs],
  );

  const handleAttackerIVChange = useCallback(
    (stat: StatName, value: number) => setAttackerIVs({ [stat]: value }),
    [setAttackerIVs],
  );

  const handleDefenderEVChange = useCallback(
    (stat: StatName, value: number) => setDefenderEVs({ [stat]: value }),
    [setDefenderEVs],
  );

  const handleDefenderIVChange = useCallback(
    (stat: StatName, value: number) => setDefenderIVs({ [stat]: value }),
    [setDefenderIVs],
  );

  const handleAttackerStageChange = useCallback(
    (stat: StatName, value: number) =>
      setAttacker({ stages: { ...(state.attacker.stages ?? {}), [stat]: value } }),
    [setAttacker, state.attacker.stages],
  );

  const handleDefenderStageChange = useCallback(
    (stat: StatName, value: number) =>
      setDefender({ stages: { ...(state.defender.stages ?? {}), [stat]: value } }),
    [setDefender, state.defender.stages],
  );

  const attackerData =
    state.attacker.speciesId > 0 ? lookupPokemon(state.attacker.speciesId) : undefined;
  const defenderData =
    state.defender.speciesId > 0 ? lookupPokemon(state.defender.speciesId) : undefined;

  const selectedMoveData = state.move.moveId > 0 ? lookupMove(state.move.moveId) : undefined;
  const isHiddenPower = selectedMoveData?.name === 'Hidden Power';

  // Max HP per side (nature never affects HP) — feeds the current-HP inputs
  const attackerMaxHp = attackerData
    ? calcStat(
        'hp',
        attackerData.baseStats.hp,
        state.attacker.ivs.hp ?? 31,
        state.attacker.evs.hp ?? 0,
        state.attacker.level,
        1,
      )
    : undefined;
  const defenderMaxHp = defenderData
    ? calcStat(
        'hp',
        defenderData.baseStats.hp,
        state.defender.ivs.hp ?? 31,
        state.defender.evs.hp ?? 0,
        state.defender.level,
        1,
      )
    : undefined;

  // Moves are offered from the attacker's learnset (the Pokemon using them).
  const attackerLearnset = useMemo(
    () =>
      attackerData && attackerData.learnset.length > 0
        ? new Set(attackerData.learnset)
        : undefined,
    [attackerData],
  );

  // A team member loaded as attacker offers exactly its registered moves.
  const teamMoveSet = useMemo(
    () =>
      state.attackerTeamMoves && state.attackerTeamMoves.length > 0
        ? new Set(state.attackerTeamMoves.map((m) => m.moveId))
        : undefined,
    [state.attackerTeamMoves],
  );

  return (
    <>
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* Attacker section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.tint }]}>{UI.calculator.attacker}</Text>
          <TouchableOpacity
            style={[styles.teamButton, { borderColor: colors.tint + '60' }]}
            onPress={() => setSwitcherOpen(true)}
            accessibilityLabel={UI.teams.myTeam}
          >
            <Text style={[styles.teamButtonText, { color: colors.tint }]}>{UI.teams.myTeam}</Text>
          </TouchableOpacity>
        </View>
        {activeTeam && (
          <TeamIconRow
            members={activeTeam.members}
            activeSpeciesId={state.attacker.speciesId > 0 ? state.attacker.speciesId : undefined}
            onLoadMember={(member) => loadTeamMember('attacker', member)}
          />
        )}
        <PokemonSelector
          selectedId={state.attacker.speciesId}
          onSelect={handleAttackerPokemonSelect}
          placeholder={UI.calculator.searchAttacker}
        />
        {state.attacker.speciesId > 0 && (
          <StatInputs
            label=""
            level={state.attacker.level}
            nature={state.attacker.nature}
            evs={state.attacker.evs}
            ivs={state.attacker.ivs}
            item={state.attacker.item}
            ability={state.attacker.ability}
            abilities={attackerData?.abilities}
            hideSpread={isOverlay}
            stages={state.attacker.stages}
            status={state.attacker.status}
            maxHp={attackerMaxHp}
            currentHp={state.attacker.currentHp}
            onLevelChange={(level) => setAttacker({ level })}
            onNatureChange={handleAttackerNatureChange}
            onEVChange={handleAttackerEVChange}
            onIVChange={handleAttackerIVChange}
            onItemChange={(item) => setAttacker({ item })}
            onAbilityChange={(ability) => setAttacker({ ability })}
            onStageChange={handleAttackerStageChange}
            onStatusChange={(status) => setAttacker({ status })}
            onCurrentHpChange={(hp) => setAttacker({ currentHp: hp })}
          />
        )}
      </View>

      {/* Move section */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.tint }]}>{UI.calculator.move}</Text>
        {/* Quick picks: the loaded team member's four registered moves, one tap each. */}
        {state.attackerTeamMoves && state.attackerTeamMoves.length > 0 && (
          <View style={styles.quickMoves}>
            {state.attackerTeamMoves.map((teamMove, index) => {
              const moveData = lookupMove(teamMove.moveId, teamMove.isStar);
              if (!moveData) return null;
              const active =
                state.move.moveId === teamMove.moveId &&
                (state.move.isStar ?? false) === (teamMove.isStar ?? false);
              return (
                <TouchableOpacity
                  key={`${teamMove.moveId}-${index}`}
                  style={[
                    styles.quickMoveChip,
                    {
                      borderColor: active ? colors.tint : colors.tabIconDefault + '50',
                      backgroundColor: active ? colors.tint + '22' : 'transparent',
                    },
                  ]}
                  onPress={() => handleMoveSelect(moveData, teamMove.isStar ?? false)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[styles.quickMoveText, { color: active ? colors.tint : colors.text }]}
                    numberOfLines={1}
                  >
                    {trMove(moveData.name)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
        <MovePicker
          selectedId={state.move.moveId}
          isStar={state.move.isStar ?? false}
          onSelect={handleMoveSelect}
          placeholder={UI.calculator.searchMove}
          learnset={teamMoveSet ?? attackerLearnset}
        />
        {isHiddenPower && (
          <View style={styles.chipGroup}>
            <Text style={[styles.chipGroupLabel, { color: colors.tabIconDefault }]}>
              {UI.calculator.hiddenPowerType}
            </Text>
            <ChipRow
              options={HIDDEN_POWER_TYPES.map((t) => ({ key: t, label: trType(t) }))}
              isActive={(key) => state.move.hiddenPowerType === key}
              onPress={(key) => setMove({ hiddenPowerType: key as TypeName })}
              colors={colors}
            />
          </View>
        )}
      </View>

      {/* Field section */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.tint }]}>{UI.field.section}</Text>

        <View style={styles.chipGroup}>
          <Text style={[styles.chipGroupLabel, { color: colors.tabIconDefault }]}>
            {UI.field.weather}
          </Text>
          <ChipRow
            options={WEATHER_OPTIONS}
            isActive={(key) => (state.field.weather ?? 'none') === key}
            onPress={(key) =>
              setField({ weather: key === 'none' ? undefined : (key as Weather) })
            }
            colors={colors}
          />
          {state.field.weather === 'hail' && (
            <Text style={[styles.chipNote, { color: colors.tabIconDefault }]}>
              {UI.field.hailChip}
            </Text>
          )}
        </View>

        <View style={styles.chipGroup}>
          <Text style={[styles.chipGroupLabel, { color: colors.tabIconDefault }]}>
            {UI.field.screens}
          </Text>
          <ChipRow
            options={[
              { key: 'isReflect', label: UI.field.reflect },
              { key: 'isLightScreen', label: UI.field.lightScreen },
            ]}
            isActive={(key) =>
              Boolean(state.field.defenderSide[key as 'isReflect' | 'isLightScreen'])
            }
            onPress={(key) => {
              const k = key as 'isReflect' | 'isLightScreen';
              setField({
                defenderSide: { ...state.field.defenderSide, [k]: !state.field.defenderSide[k] },
              });
            }}
            colors={colors}
          />
        </View>

        <View style={styles.chipGroup}>
          <Text style={[styles.chipGroupLabel, { color: colors.tabIconDefault }]}>
            {UI.field.tailwind}
          </Text>
          <ChipRow
            options={[
              { key: 'attacker', label: UI.calculator.attacker },
              { key: 'defender', label: UI.calculator.defender },
            ]}
            isActive={(key) =>
              key === 'attacker'
                ? Boolean(state.field.attackerSide.isTailwind)
                : Boolean(state.field.defenderSide.isTailwind)
            }
            onPress={(key) => {
              if (key === 'attacker') {
                setField({
                  attackerSide: {
                    ...state.field.attackerSide,
                    isTailwind: !state.field.attackerSide.isTailwind,
                  },
                });
              } else {
                setField({
                  defenderSide: {
                    ...state.field.defenderSide,
                    isTailwind: !state.field.defenderSide.isTailwind,
                  },
                });
              }
            }}
            colors={colors}
          />
        </View>
      </View>

      {/* Damage result */}
      <View style={styles.section}>
        <DamageResultDisplay result={state.result} scenarios={scenarios} />
      </View>

      {/* Defender section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.tint }]}>{UI.calculator.defender}</Text>
          <TouchableOpacity
            style={[styles.teamButton, { borderColor: colors.tint + '60' }]}
            onPress={() => setDefenderPickerOpen(true)}
            accessibilityLabel={UI.teams.myTeam}
          >
            <Text style={[styles.teamButtonText, { color: colors.tint }]}>{UI.teams.myTeam}</Text>
          </TouchableOpacity>
        </View>
        <PokemonSelector
          selectedId={state.defender.speciesId}
          onSelect={handleDefenderPokemonSelect}
          placeholder={UI.calculator.searchDefender}
        />
        {state.defender.speciesId > 0 && (
          <StatInputs
            label=""
            level={state.defender.level}
            nature={state.defender.nature}
            evs={state.defender.evs}
            ivs={state.defender.ivs}
            item={state.defender.item}
            ability={state.defender.ability}
            abilities={defenderData?.abilities}
            hideSpread={isOverlay}
            stages={state.defender.stages}
            status={state.defender.status}
            maxHp={defenderMaxHp}
            currentHp={state.defender.currentHp}
            onLevelChange={(level) => setDefender({ level })}
            onNatureChange={handleDefenderNatureChange}
            onEVChange={handleDefenderEVChange}
            onIVChange={handleDefenderIVChange}
            onItemChange={(item) => setDefender({ item })}
            onAbilityChange={(ability) => setDefender({ ability })}
            onStageChange={handleDefenderStageChange}
            onStatusChange={(status) => setDefender({ status })}
            onCurrentHpChange={(hp) => setDefender({ currentHp: hp })}
          />
        )}
      </View>
    </ScrollView>

    <TeamPickerModal
      visible={defenderPickerOpen}
      side="defender"
      onClose={() => setDefenderPickerOpen(false)}
    />
    <TeamSwitcherModal
      visible={switcherOpen}
      teams={teams}
      activeTeamId={activeTeam?.id ?? null}
      onSelect={selectTeam}
      onClose={() => setSwitcherOpen(false)}
    />
    </>
  );
}

export default memo(CalculatorPanel);

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 20,
    paddingBottom: 160,
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  teamButton: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  teamButtonText: {
    fontSize: 12,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  quickMoves: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  quickMoveChip: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  quickMoveText: {
    fontSize: 13,
    fontWeight: '600',
  },
  chipGroup: {
    gap: 6,
  },
  chipGroupLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  chipNote: {
    fontSize: 11,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginRight: 6,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '500',
  },
});
