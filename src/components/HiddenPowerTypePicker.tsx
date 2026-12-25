// PokeCalc — Hidden Power type selector
// Hidden Power can be any type except Normal (PokeMMO: chosen freely, 60 BP).

import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { TYPE_NAMES, TypeName } from '../engine/types';
import { trType, UI } from '../i18n/es';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

export const HIDDEN_POWER_TYPES: TypeName[] = TYPE_NAMES.filter((t) => t !== 'NORMAL');

interface HiddenPowerTypePickerProps {
  value?: TypeName;
  onChange: (type: TypeName) => void;
}

export function HiddenPowerTypePicker({ value, onChange }: HiddenPowerTypePickerProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  return (
    <View style={styles.group}>
      <Text style={[styles.label, { color: colors.tabIconDefault }]}>
        {UI.calculator.hiddenPowerType}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {HIDDEN_POWER_TYPES.map((type) => {
          const active = value === type;
          return (
            <View
              key={type}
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
                onPress={() => onChange(type)}
              >
                {trType(type)}
              </Text>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

export default HiddenPowerTypePicker;

const styles = StyleSheet.create({
  group: {
    gap: 6,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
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
