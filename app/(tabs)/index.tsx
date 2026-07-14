// PokeCalc — Main calculator screen
// Wires CalculatorContext with PokemonSelector, MovePicker, StatInputs, DamageResult

import React, { useCallback, useEffect } from 'react';
import { View, ScrollView, StyleSheet, View as RNView, Text } from 'react-native';
import { CalculatorProvider, useCalculatorActions } from '@/src/context/CalculatorContext';
import { PokemonInput, NatureName, StatName } from '@/src/engine/types';
import PokemonSelector from '@/src/components/PokemonSelector';
import MovePicker from '@/src/components/MovePicker';
import StatInputs from '@/src/components/StatInputs';
import DamageResultDisplay from '@/src/components/DamageResult';
import BannerAd, { TEST_BANNER_AD_UNIT_ID } from '@/src/ads/BannerAd';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { lookupMoveByName } from '@/src/data/moves';

function CalculatorContent() {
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
    reset,
  } = useCalculatorActions();

  // Recalculate whenever inputs change
  useEffect(() => {
    if (state.attacker.speciesId > 0 && state.defender.speciesId > 0 && state.move.moveId > 0) {
      doCalculate();
    }
  }, [
    state.attacker.speciesId,
    state.attacker.level,
    state.attacker.nature,
    state.attacker.evs,
    state.attacker.ivs,
    state.attacker.item,
    state.attacker.ability,
    state.defender.speciesId,
    state.defender.level,
    state.defender.nature,
    state.defender.evs,
    state.defender.ivs,
    state.defender.item,
    state.defender.ability,
    state.move.moveId,
    state.move.isStar,
    state.field,
  ]);

  const handleAttackerPokemonSelect = useCallback(
    (pokemon: { id: number }) => setAttacker({ speciesId: pokemon.id }),
    [setAttacker],
  );

  const handleDefenderPokemonSelect = useCallback(
    (pokemon: { id: number }) => setDefender({ speciesId: pokemon.id }),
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

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* Attacker section */}
        <RNView style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.tint }]}>Attacker</Text>
          <PokemonSelector
            selectedId={state.attacker.speciesId}
            onSelect={handleAttackerPokemonSelect}
            placeholder="Search attacker..."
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
              onLevelChange={(level) => setAttacker({ level })}
              onNatureChange={handleAttackerNatureChange}
              onEVChange={handleAttackerEVChange}
              onIVChange={handleAttackerIVChange}
              onItemChange={(item) => setAttacker({ item })}
              onAbilityChange={(ability) => setAttacker({ ability })}
            />
          )}
        </RNView>

        {/* Move section */}
        <RNView style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.tint }]}>Move</Text>
          <MovePicker
            selectedId={state.move.moveId}
            isStar={state.move.isStar ?? false}
            onSelect={handleMoveSelect}
            placeholder="Search move..."
          />
        </RNView>

        {/* Damage result */}
        <RNView style={styles.section}>
          <DamageResultDisplay result={state.result} />
        </RNView>

        {/* Defender section */}
        <RNView style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.tint }]}>Defender</Text>
          <PokemonSelector
            selectedId={state.defender.speciesId}
            onSelect={handleDefenderPokemonSelect}
            placeholder="Search defender..."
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
              onLevelChange={(level) => setDefender({ level })}
              onNatureChange={handleDefenderNatureChange}
              onEVChange={handleDefenderEVChange}
              onIVChange={handleDefenderIVChange}
              onItemChange={(item) => setDefender({ item })}
              onAbilityChange={(ability) => setDefender({ ability })}
            />
          )}
        </RNView>
      </ScrollView>

      {/* AdMob banner — pinned to bottom, layout-safe */}
      <BannerAd adUnitID={TEST_BANNER_AD_UNIT_ID} />
    </View>
  );
}

export default function CalculatorScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  return (
    <CalculatorProvider>
      <CalculatorContent />
    </CalculatorProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 20,
    paddingBottom: 32,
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
});
