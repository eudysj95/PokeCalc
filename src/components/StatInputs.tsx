// PokeCalc — EV, IV, nature, level, item, ability inputs
// Renders stat input fields for a single Pokemon (attacker or defender)

import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { StatName, NatureName, AbilityData, NATURE_CHART, StatusName } from '../engine/types';
import { trNature, UI, STATUS_ES } from '../i18n/es';
import { getAllItems } from '../data/items';
import { getAllAbilities, lookupAbilityByName } from '../data/abilities';
import SearchPicker from './SearchPicker';
import { overlayInputFocused } from '../overlay/overlayWindowFocus';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

interface StatInputsProps {
  label: string;
  level: number;
  nature: NatureName;
  evs: Partial<Record<StatName, number>>;
  ivs: Partial<Record<StatName, number>>;
  item?: string;
  ability?: string;
  /** English names of the selected Pokemon's abilities (filters the picker). */
  abilities?: string[];
  /** Combat stat stages (-6..+6). */
  stages?: Partial<Record<StatName, number>>;
  /** Major status condition. */
  status?: StatusName;
  /** Max HP of the selected species (computed by the panel). */
  maxHp?: number;
  /** Current HP; undefined means full HP. */
  currentHp?: number;
  onLevelChange: (level: number) => void;
  onNatureChange: (nature: NatureName) => void;
  onEVChange: (stat: StatName, value: number) => void;
  onIVChange: (stat: StatName, value: number) => void;
  onItemChange: (item: string) => void;
  onAbilityChange: (ability: string) => void;
  onStageChange?: (stat: StatName, value: number) => void;
  onStatusChange?: (status: StatusName | undefined) => void;
  onCurrentHpChange?: (hp: number | undefined) => void;
  /** Hide nature/EV/IV editors, combat stages and status condition (overlay
   *  quick mode: spreads come from the team or the reference scenarios).
   *  Keeps level, current HP, item and ability. */
  hideSpread?: boolean;
}

const STAT_LABELS: Record<StatName, string> = {
  hp: 'HP',
  attack: 'Atk',
  defense: 'Def',
  spattack: 'SpA',
  spdefense: 'SpD',
  speed: 'Spe',
};

const STAT_ORDER: StatName[] = ['hp', 'attack', 'defense', 'spattack', 'spdefense', 'speed'];

// Stats that get combat stage steppers (damage stats + Speed for turn order)
const STAGE_STATS: StatName[] = ['attack', 'defense', 'spattack', 'spdefense', 'speed'];

const NATURE_NAMES: NatureName[] = [
  'hardy', 'lonely', 'adamant', 'naughty', 'bold', 'docile', 'impish', 'lax',
  'timid', 'hasty', 'serious', 'jolly', 'naive', 'modest', 'mild', 'quiet',
  'bashful', 'rash', 'relaxed', 'sassy', 'careful', 'quirky', 'brave', 'calm', 'gentle',
];

const NATURE_OPTIONS = NATURE_NAMES.map((n) => {
  const chart = NATURE_CHART[n];
  if (!chart.increase) return { value: n, label: `${n} (neutral)` };
  const inc = STAT_LABELS[chart.increase].toUpperCase();
  const dec = chart.decrease ? STAT_LABELS[chart.decrease].toUpperCase() : '';
  return { value: n, label: `${n} (+${inc}, -${dec})` };
});

const ITEM_OPTIONS = getAllItems();
const ABILITY_OPTIONS = getAllAbilities();

// 'none' maps to undefined (no status)
const STATUS_OPTIONS: { value: StatusName | 'none'; label: string }[] = [
  { value: 'none', label: STATUS_ES.none },
  { value: 'brn', label: STATUS_ES.brn },
  { value: 'par', label: STATUS_ES.par },
  { value: 'psn', label: STATUS_ES.psn },
  { value: 'tox', label: STATUS_ES.tox },
  { value: 'slp', label: STATUS_ES.slp },
  { value: 'frz', label: STATUS_ES.frz },
];

interface StatNumberInputProps {
  value: number;
  min: number;
  max: number;
  maxLength: number;
  onCommit: (value: number) => void;
  style?: object;
}

/**
 * Numeric field that clears on focus and restores the committed value when
 * left empty: the default digits (0/31) never fight with typing, and a
 * field tapped by mistake keeps its number.
 */
function StatNumberInput({
  value,
  min,
  max,
  maxLength,
  onCommit,
  style,
}: StatNumberInputProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const handleFocus = useCallback(() => {
    overlayInputFocused(true);
    setDraft('');
  }, []);

  const handleChange = useCallback(
    (text: string) => {
      setDraft(text);
      const num = parseInt(text, 10);
      if (isNaN(num)) return; // empty while editing → keep last committed value
      const clamped = Math.max(min, Math.min(max, num));
      onCommit(clamped);
      if (String(clamped) !== text) setDraft(String(clamped));
    },
    [min, max, onCommit],
  );

  const handleBlur = useCallback(() => {
    overlayInputFocused(false);
    if (draft === null) return;
    const num = parseInt(draft, 10);
    if (isNaN(num)) {
      // Nothing typed → restore the pre-focus value: the field default for
      // untouched fields (0/31), the current EV/IV otherwise (no data loss).
      onCommit(value);
    }
    setDraft(null);
  }, [draft, value, onCommit]);
  return (
    <TextInput
      style={style}
      value={draft ?? value.toString()}
      onChangeText={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      keyboardType="number-pad"
      maxLength={maxLength}
    />
  );
}

/**
 * Stat input panel for a single Pokemon.
 * Shows level, nature, EVs (0-252 per stat, max 510 total), IVs (0-31), item, and ability.
 */
export default function StatInputs({
  label,
  level,
  nature,
  evs,
  ivs,
  item = '',
  ability = '',
  abilities,
  stages,
  status,
  maxHp,
  currentHp,
  onLevelChange,
  onNatureChange,
  onEVChange,
  onIVChange,
  onItemChange,
  onAbilityChange,
  onStageChange,
  onStatusChange,
  onCurrentHpChange,
  hideSpread,
}: StatInputsProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  // Only the selected Pokemon's abilities are offered (falls back to the
  // full list when the species has no data).
  const abilityOptions = useMemo(() => {
    if (!abilities || abilities.length === 0) return ABILITY_OPTIONS;
    const opts: AbilityData[] = [];
    for (const name of abilities) {
      const entry = lookupAbilityByName(name);
      if (entry) opts.push(entry);
    }
    return opts.length > 0 ? opts : ABILITY_OPTIONS;
  }, [abilities]);

  const handleLevelChange = useCallback(
    (text: string) => {
      const num = parseInt(text, 10);
      if (!isNaN(num)) {
        onLevelChange(Math.max(1, Math.min(100, num)));
      }
    },
    [onLevelChange],
  );

  const totalEVs = STAT_ORDER.reduce((sum, stat) => sum + (evs[stat] ?? 0), 0);

  // Show nature increment/decrement hints
  const currentNatureChart = NATURE_CHART[nature];

  const handleStageChange = useCallback(
    (stat: StatName, delta: number) => {
      if (!onStageChange) return;
      const current = stages?.[stat] ?? 0;
      const next = Math.max(-6, Math.min(6, current + delta));
      if (next !== current) onStageChange(stat, next);
    },
    [onStageChange, stages],
  );

  const handleCurrentHpChange = useCallback(
    (text: string) => {
      if (!onCurrentHpChange || maxHp == null) return;
      const num = parseInt(text, 10);
      if (isNaN(num)) {
        onCurrentHpChange(undefined); // empty = full HP
      } else {
        const clamped = Math.max(0, Math.min(maxHp, num));
        // Full HP is stored as undefined so the state stays clean
        onCurrentHpChange(clamped === maxHp ? undefined : clamped);
      }
    },
    [onCurrentHpChange, maxHp],
  );

  return (
    <View style={styles.container}>
      <Text style={[styles.sectionLabel, { color: colors.text }]}>{label}</Text>

      {/* Level + Nature row */}
      <View style={styles.levelNatureRow}>
        <View style={styles.levelContainer}>
          <Text style={[styles.fieldLabel, { color: colors.tabIconDefault }]}>{UI.stats.level}</Text>
          <TextInput
            style={[styles.levelInput, { color: colors.text, borderColor: colors.tabIconDefault + '40' }]}
            value={level.toString()}
            onChangeText={handleLevelChange}
            onFocus={() => overlayInputFocused(true)}
            onBlur={() => overlayInputFocused(false)}
            keyboardType="number-pad"
            maxLength={3}
          />
        </View>

        {!hideSpread && (
        <View style={styles.natureContainer}>
          <Text style={[styles.fieldLabel, { color: colors.tabIconDefault }]}>{UI.stats.nature}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.natureScroller}>
            {NATURE_OPTIONS.map((opt) => (
              <View
                key={opt.value}
                style={[
                  styles.natureChip,
                  {
                    backgroundColor: nature === opt.value ? colors.tint : 'transparent',
                    borderColor: nature === opt.value ? colors.tint : colors.tabIconDefault + '40',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.natureChipText,
                    { color: nature === opt.value ? colors.background : colors.text },
                  ]}
                  onPress={() => onNatureChange(opt.value as NatureName)}
                >
                  {trNature(opt.value)}
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>
        )}

        {hideSpread && (
          <View style={styles.natureContainer}>
            <Text style={[styles.fieldLabel, { color: colors.tabIconDefault }]}>{UI.stats.nature}</Text>
            <View
              style={[
                styles.natureChip,
                { alignSelf: 'flex-start', backgroundColor: colors.tint, borderColor: colors.tint },
              ]}
            >
              <Text style={[styles.natureChipText, { color: colors.background }]}>
                {trNature(nature)}
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* Current HP (full HP when left at max) */}
      {maxHp != null && onCurrentHpChange && (
        <View style={styles.hpRow}>
          <Text style={[styles.fieldLabel, { color: colors.tabIconDefault }]}>
            {UI.stats.currentHp}
          </Text>
          <TextInput
            style={[
              styles.levelInput,
              { color: colors.text, borderColor: colors.tabIconDefault + '40' },
            ]}
            value={String(currentHp ?? maxHp)}
            onChangeText={handleCurrentHpChange}
            onFocus={() => overlayInputFocused(true)}
            onBlur={() => overlayInputFocused(false)}
            keyboardType="number-pad"
            maxLength={4}
          />
          <Text style={[styles.hpMax, { color: colors.tabIconDefault }]}>
            / {maxHp} {UI.result.hpUnit}
          </Text>
        </View>
      )}

      {!hideSpread && <>
      {/* EVs section */}
      <View style={styles.statSection}>
        <View style={styles.statHeader}>
          <Text style={[styles.statSectionTitle, { color: colors.text }]}>EVs</Text>
          <Text
            style={[
              styles.evTotal,
              { color: totalEVs > 510 ? '#FF4444' : totalEVs === 510 ? '#44BB44' : colors.tabIconDefault },
            ]}
          >
            {totalEVs}/510
          </Text>
        </View>
        <View style={styles.statGrid}>
          {STAT_ORDER.map((stat) => (
            <View key={stat} style={styles.statCell}>
              <Text style={[styles.statLabel, { color: colors.tabIconDefault }]}>{STAT_LABELS[stat]}</Text>
              <StatNumberInput
                value={evs[stat] ?? 0}
                min={0}
                max={252}
                maxLength={3}
                onCommit={(v) => onEVChange(stat, v)}
                style={[styles.statInput, { color: colors.text, borderColor: colors.tabIconDefault + '40' }]}
              />
            </View>
          ))}
        </View>
      </View>

      {/* IVs section */}
      <View style={styles.statSection}>
        <Text style={[styles.statSectionTitle, { color: colors.text }]}>IVs</Text>
        <View style={styles.statGrid}>
          {STAT_ORDER.map((stat) => (
            <View key={stat} style={styles.statCell}>
              <Text style={[styles.statLabel, { color: colors.tabIconDefault }]}>{STAT_LABELS[stat]}</Text>
              <StatNumberInput
                value={ivs[stat] ?? 31}
                min={0}
                max={31}
                maxLength={2}
                onCommit={(v) => onIVChange(stat, v)}
                style={[styles.statInput, { color: colors.text, borderColor: colors.tabIconDefault + '40' }]}
              />
            </View>
          ))}
        </View>
      </View>

      </>}
      {/* Combat stages — hidden when no handler (e.g. team set editor) or in quick mode */}
      {onStageChange && !hideSpread && (
      <View style={styles.statSection}>
        <Text style={[styles.statSectionTitle, { color: colors.text }]}>{UI.stats.stages}</Text>
        <View style={styles.statGrid}>
          {STAGE_STATS.map((stat) => {
            const value = stages?.[stat] ?? 0;
            return (
              <View key={stat} style={styles.stageCell}>
                <Text style={[styles.statLabel, { color: colors.tabIconDefault }]}>
                  {STAT_LABELS[stat]}
                </Text>
                <View style={styles.stageRow}>
                  <TouchableOpacity
                    style={[styles.stageButton, { borderColor: colors.tabIconDefault + '60' }]}
                    onPress={() => handleStageChange(stat, -1)}
                    disabled={!onStageChange || value <= -6}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    accessibilityLabel={`-1 ${STAT_LABELS[stat]}`}
                  >
                    <Text
                      style={[
                        styles.stageButtonText,
                        { color: value <= -6 ? colors.tabIconDefault + '60' : colors.text },
                      ]}
                    >
                      −
                    </Text>
                  </TouchableOpacity>
                  <Text
                    style={[
                      styles.stageValue,
                      { color: value === 0 ? colors.tabIconDefault : value > 0 ? '#44BB44' : '#FF4444' },
                    ]}
                  >
                    {value > 0 ? `+${value}` : value}
                  </Text>
                  <TouchableOpacity
                    style={[styles.stageButton, { borderColor: colors.tabIconDefault + '60' }]}
                    onPress={() => handleStageChange(stat, 1)}
                    disabled={!onStageChange || value >= 6}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    accessibilityLabel={`+1 ${STAT_LABELS[stat]}`}
                  >
                    <Text
                      style={[
                        styles.stageButtonText,
                        { color: value >= 6 ? colors.tabIconDefault + '60' : colors.text },
                      ]}
                    >
                      +
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>
      </View>
      )}

      {/* Status condition */}
      {onStatusChange && !hideSpread && (
        <View style={styles.statSection}>
          <Text style={[styles.statSectionTitle, { color: colors.text }]}>{UI.stats.condition}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.natureScroller}>
            {STATUS_OPTIONS.map((opt) => {
              const active = (status ?? 'none') === opt.value;
              return (
                <View
                  key={opt.value}
                  style={[
                    styles.natureChip,
                    {
                      backgroundColor: active ? colors.tint : 'transparent',
                      borderColor: active ? colors.tint : colors.tabIconDefault + '40',
                    },
                  ]}
                >
            <Text
              style={[
                styles.natureChipText,
                { color: active ? colors.background : colors.text },
              ]}
              onPress={() =>
                onStatusChange(opt.value === 'none' ? undefined : (opt.value as StatusName))
              }
            >
                    {opt.label}
                  </Text>
                </View>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Item + Ability */}
      <View style={styles.itemAbilityRow}>
        <View style={styles.itemContainer}>
          <Text style={[styles.fieldLabel, { color: colors.tabIconDefault }]}>{UI.stats.item}</Text>
          <SearchPicker
            options={ITEM_OPTIONS}
            value={item}
            onChange={onItemChange}
            placeholder={UI.stats.itemPlaceholder}
          />
        </View>
        <View style={styles.abilityContainer}>
          <Text style={[styles.fieldLabel, { color: colors.tabIconDefault }]}>{UI.stats.ability}</Text>
          <SearchPicker
            options={abilityOptions}
            value={ability}
            onChange={onAbilityChange}
            placeholder={UI.stats.abilityPlaceholder}
            showAllOnFocus
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  sectionLabel: {
    fontSize: 18,
    fontWeight: '700',
  },
  levelNatureRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  levelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  natureContainer: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  levelInput: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 16,
    width: 50,
    textAlign: 'center',
  },
  hpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  hpMax: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  natureScroller: {
    flexDirection: 'row',
  },
  natureChip: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginRight: 6,
  },
  natureChipText: {
    fontSize: 11,
    fontWeight: '500',
  },
  statSection: {
    gap: 6,
  },
  statHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statSectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  evTotal: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statCell: {
    alignItems: 'center',
    width: 48,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4,
  },
  statInput: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 6,
    fontSize: 14,
    width: 48,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  stageCell: {
    alignItems: 'center',
    width: 72,
  },
  stageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stageButton: {
    borderWidth: 1,
    borderRadius: 6,
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageButtonText: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 18,
  },
  stageValue: {
    fontSize: 14,
    fontWeight: '700',
    width: 28,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  itemAbilityRow: {
    flexDirection: 'row',
    gap: 12,
  },
  itemContainer: {
    flex: 1,
  },
  abilityContainer: {
    flex: 1,
  },
});
