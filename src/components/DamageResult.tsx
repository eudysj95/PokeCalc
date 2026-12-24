// PokeCalc — Damage result display
// Shows min/max damage (with % of defender HP), all 16 rolls, and KO percentage

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { DamageResult as DamageResultType } from '../engine/types';
import { trDescription, UI } from '../i18n/es';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

interface DamageResultProps {
  result: DamageResultType | null;
  /** Optional reference damage lines (e.g. defender max bulk vs no bulk). */
  scenarios?: { key: string; label: string; result: DamageResultType }[];
}

/**
 * Damage result display panel.
 * Shows:
 * - Description line (e.g. "Garchomp Earthquake vs. Heatran")
 * - Min — Max damage range with % of the defender's max HP
 * - Defender's max HP
 * - KO percentage with visual bar
 * - All 16 damage rolls in a grid
 */
export default function DamageResultDisplay({ result, scenarios }: DamageResultProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  if (!result) {
    return (
      <View style={[styles.container, { borderColor: colors.tabIconDefault + '30' }]}>
        <Text style={[styles.emptyText, { color: colors.tabIconDefault }]}>
          {UI.calculator.emptyResult}
        </Text>
      </View>
    );
  }

  if (result.rolls.length === 0) {
    return (
      <View style={[styles.container, { borderColor: colors.tabIconDefault + '30' }]}>
        <Text style={[styles.descriptionText, { color: colors.text }]}>{trDescription(result.description)}</Text>
        <Text style={[styles.immuneText, { color: '#FF4444' }]}>{UI.result.noEffect}</Text>
      </View>
    );
  }

  const koColor = result.koPct >= 100 ? '#FF4444' : result.koPct >= 50 ? '#FFaa00' : result.koPct > 0 ? '#FFD700' : colors.tabIconDefault;
  const defenderHp = result.defenderHp ?? 0;
  const defenderCurrentHp = result.defenderCurrentHp;
  const hpLabel =
    defenderCurrentHp != null && defenderCurrentHp < defenderHp
      ? `${defenderCurrentHp}/${defenderHp}`
      : `${defenderHp}`;
  const minPct = defenderHp > 0 ? Math.round((result.min / defenderHp) * 100) : 0;
  const maxPct = defenderHp > 0 ? Math.round((result.max / defenderHp) * 100) : 0;

  return (
    <View style={[styles.container, { borderColor: colors.tabIconDefault + '30' }]}>
      {/* Description */}
      <Text style={[styles.descriptionText, { color: colors.text }]}>{trDescription(result.description)}</Text>

      {/* Min — Max */}
      <View style={styles.rangeRow}>
        <Text style={[styles.rangeText, { color: colors.text }]}>
          {result.min} — {result.max}
        </Text>
        {result.hits && (
          <Text style={[styles.hitsBadge, { color: colors.text }]}>
            ×{result.hits[0]}–{result.hits[1]}
          </Text>
        )}
        <Text style={[styles.damageLabel, { color: colors.tabIconDefault }]}>{UI.result.damage}</Text>
      </View>

      {/* Defender HP + damage as % of max HP */}
      {defenderHp > 0 && (
        <Text style={[styles.hpText, { color: colors.tabIconDefault }]}>
          {UI.result.defenderHp}: {hpLabel} {UI.result.hpUnit} · {minPct}–{maxPct}% {UI.result.hpPercent}
        </Text>
      )}

      {/* Effective speeds / turn order */}
      {result.attackerSpeed != null && result.defenderSpeed != null && (
        <Text style={[styles.hpText, { color: colors.tabIconDefault }]}>
          {UI.result.speed}: {result.attackerSpeed} vs {result.defenderSpeed} ·{' '}
          {result.attackerSpeed === result.defenderSpeed
            ? UI.result.tie
            : `${UI.result.first}: ${result.fasterName ?? ''}`}
        </Text>
      )}

      {/* Reference spreads (defender max bulk vs no defensive investment) */}
      {scenarios && scenarios.length > 0 && (
        <View style={styles.scenarios}>
          <Text style={[styles.scenarioTitle, { color: colors.tabIconDefault }]}>
            {UI.result.scenariosTitle}
          </Text>
          {scenarios.map((scenario) => {
            if (scenario.result.rolls.length === 0) {
              return (
                <View key={scenario.key} style={styles.scenarioRow}>
                  <Text style={[styles.scenarioLabel, { color: colors.text }]}>{scenario.label}</Text>
                  <Text style={[styles.scenarioValue, { color: '#FF4444' }]}>{UI.result.noEffect}</Text>
                </View>
              );
            }
            const dHp = scenario.result.defenderHp ?? 0;
            const pMin = dHp > 0 ? Math.round((scenario.result.min / dHp) * 100) : 0;
            const pMax = dHp > 0 ? Math.round((scenario.result.max / dHp) * 100) : 0;
            return (
              <View key={scenario.key} style={styles.scenarioRow}>
                <Text style={[styles.scenarioLabel, { color: colors.text }]}>{scenario.label}</Text>
                <Text style={[styles.scenarioValue, { color: colors.text }]}>
                  {scenario.result.min}–{scenario.result.max} · {pMin}–{pMax}%
                </Text>
              </View>
            );
          })}
        </View>
      )}

      {/* KO% */}
      <View style={styles.koSection}>
        <View style={styles.koHeader}>
          <Text style={[styles.koLabel, { color: colors.text }]}>{UI.result.koChance}</Text>
          <Text style={[styles.koValue, { color: koColor }]}>{result.koPct}%</Text>
        </View>
        <View style={[styles.koBarBg, { backgroundColor: colors.tabIconDefault + '20' }]}>
          <View
            style={[
              styles.koBarFill,
              { backgroundColor: koColor, width: `${result.koPct}%` as any },
            ]}
          />
        </View>
      </View>

      {/* 16 Rolls */}
      <View style={styles.rollsSection}>
        <Text style={[styles.rollsLabel, { color: colors.tabIconDefault }]}>
          {result.hits ? UI.result.rollsPerHit : UI.result.allRolls}
        </Text>
        <View style={styles.rollsGrid}>
          {result.rolls.map((roll, i) => (
            <View key={i} style={styles.rollCell}>
              <Text
                style={[
                  styles.rollText,
                  {
                    color: roll >= (result.rolls[result.rolls.length - 1]) ? '#FF4444' : roll <= result.rolls[0] ? '#44BB44' : colors.text,
                  },
                ]}
              >
                {roll}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    gap: 10,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 20,
  },
  descriptionText: {
    fontSize: 13,
    fontWeight: '600',
  },
  immuneText: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    paddingVertical: 10,
  },
  rangeRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  rangeText: {
    fontSize: 32,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  hitsBadge: {
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(128,128,128,0.15)',
    overflow: 'hidden',
  },
  damageLabel: {
    fontSize: 13,
  },
  hpText: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    marginTop: -4,
  },
  scenarios: {
    gap: 4,
    paddingVertical: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(128,128,128,0.3)',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(128,128,128,0.3)',
  },
  scenarioTitle: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  scenarioRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  scenarioLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  scenarioValue: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  koSection: {
    gap: 6,
  },  koHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  koLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  koValue: {
    fontSize: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  koBarBg: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  koBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  rollsSection: {
    gap: 6,
  },
  rollsLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  rollsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  rollCell: {
    width: 40,
    height: 28,
    borderRadius: 4,
    backgroundColor: 'rgba(128,128,128,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rollText: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
