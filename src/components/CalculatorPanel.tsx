// PokeCalc — Calculator panel
// Reusable calculator form (attacker, move, result, defender) shared by the
// Calculator tab and the Android floating overlay. Assumes it is rendered
// inside a CalculatorProvider.

import React, { useCallback, useEffect, useMemo } from 'react';
import { View, ScrollView, StyleSheet, Text } from 'react-native';
import { useCalculatorActions } from '../context/CalculatorContext';
import { PokemonData, NatureName, StatName, TYPE_NAMES, TypeName } from '../engine/types';
import { lookupPokemon } from '../data/pokemon';
import { lookupMove } from '../data/moves';
import PokemonSelector from './PokemonSelector';
import MovePicker from './MovePicker';
import StatInputs from './StatInputs';
import DamageResultDisplay from './DamageResult';
import { trType, UI } from '../i18n/es';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

// Hidden Power can be any type except Normal (PokeMMO: chosen freely, 60 BP)
const HIDDEN_POWER_TYPES: TypeName[] = TYPE_NAMES.filter((t) => t !== 'NORMAL');

interface CalculatorPanelProps {
  /** Called when the user selects a Pokemon or move and inputs change. */
  onSelectionChange?: () => void;
}

/**
 * Self-contained calculator form. Renders inside a ScrollView so it works
 * both full-screen (Calculator tab) and inside the floating overlay window.
 */
export default function CalculatorPanel({ onSelectionChange }: CalculatorPanelProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const {
    state,
    setAttacker,
    setDefender,
    setMove,
    setAttackerEVs,
    setAttackerIVs,
    setDefenderEVs,
    setDefenderIVs,
    doCalculate,
  } = useCalculatorActions();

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
    state.defender.speciesId,
    state.defender.level,
    state.defender.nature,
    state.defender.evs,
    state.defender.ivs,
    state.defender.item,
    state.defender.ability,
    state.defender.stages,
    state.defender.status,
    state.move.moveId,
    state.move.isStar,
    state.move.hiddenPowerType,
    state.field,
    doCalculate,
    onSelectionChange,
  ]);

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

  // Moves are offered from the attacker's learnset (the Pokemon using them).
  const attackerLearnset = useMemo(
    () =>
      attackerData && attackerData.learnset.length > 0
        ? new Set(attackerData.learnset)
        : undefined,
    [attackerData],
  );

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* Attacker section */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.tint }]}>{UI.calculator.attacker}</Text>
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
            stages={state.attacker.stages}
            status={state.attacker.status}
            onLevelChange={(level) => setAttacker({ level })}
            onNatureChange={handleAttackerNatureChange}
            onEVChange={handleAttackerEVChange}
            onIVChange={handleAttackerIVChange}
            onItemChange={(item) => setAttacker({ item })}
            onAbilityChange={(ability) => setAttacker({ ability })}
            onStageChange={handleAttackerStageChange}
            onStatusChange={(status) => setAttacker({ status })}
          />
        )}
      </View>

      {/* Move section */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.tint }]}>{UI.calculator.move}</Text>
        <MovePicker
          selectedId={state.move.moveId}
          isStar={state.move.isStar ?? false}
          onSelect={handleMoveSelect}
          placeholder={UI.calculator.searchMove}
          learnset={attackerLearnset}
        />
        {isHiddenPower && (
          <View style={styles.hpTypeGroup}>
            <Text style={[styles.hpTypeLabel, { color: colors.tabIconDefault }]}>
              {UI.calculator.hiddenPowerType}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {HIDDEN_POWER_TYPES.map((type) => {
                const active = state.move.hiddenPowerType === type;
                return (
                  <View
                    key={type}
                    style={[
                      styles.hpChip,
                      {
                        backgroundColor: active ? colors.tint : 'transparent',
                        borderColor: active ? colors.tint : colors.tabIconDefault + '40',
                      },
                    ]}
                  >
                    <Text
                      style={[styles.hpChipText, { color: active ? '#fff' : colors.text }]}
                      onPress={() => setMove({ hiddenPowerType: type })}
                    >
                      {trType(type)}
                    </Text>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        )}
      </View>

      {/* Damage result */}
      <View style={styles.section}>
        <DamageResultDisplay result={state.result} />
      </View>

      {/* Defender section */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.tint }]}>{UI.calculator.defender}</Text>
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
            stages={state.defender.stages}
            status={state.defender.status}
            onLevelChange={(level) => setDefender({ level })}
            onNatureChange={handleDefenderNatureChange}
            onEVChange={handleDefenderEVChange}
            onIVChange={handleDefenderIVChange}
            onItemChange={(item) => setDefender({ item })}
            onAbilityChange={(ability) => setDefender({ ability })}
            onStageChange={handleDefenderStageChange}
            onStatusChange={(status) => setDefender({ status })}
          />
        )}
      </View>
    </ScrollView>
  );
}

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
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  hpTypeGroup: {
    gap: 6,
  },
  hpTypeLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  hpChip: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginRight: 6,
  },
  hpChipText: {
    fontSize: 11,
    fontWeight: '500',
  },
});
