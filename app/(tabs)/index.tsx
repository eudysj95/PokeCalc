// PokeCalc — Main calculator screen
// Wires CalculatorContext with the shared CalculatorPanel

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { CalculatorProvider } from '@/src/context/CalculatorContext';
import CalculatorPanel from '@/src/components/CalculatorPanel';
import BannerAd, { TEST_BANNER_AD_UNIT_ID } from '@/src/ads/BannerAd';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

export default function CalculatorScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  return (
    <CalculatorProvider>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <CalculatorPanel />
        {/* AdMob banner — pinned to bottom, layout-safe */}
        <BannerAd adUnitID={TEST_BANNER_AD_UNIT_ID} />
      </View>
    </CalculatorProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
