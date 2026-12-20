// PokeCalc — Main calculator screen
// Wires CalculatorContext with the shared CalculatorPanel

import React, { useCallback, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, BackHandler } from 'react-native';
import { CalculatorProvider } from '@/src/context/CalculatorContext';
import CalculatorPanel from '@/src/components/CalculatorPanel';
import BannerAd from '@/src/ads/BannerAd';
import { BANNER_AD_UNIT_ID } from '@/src/ads/adUnits';
import { showOverlay, isOverlaySupported } from '@/src/overlay/OverlayManager';
import { UI } from '@/src/i18n/es';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

export default function CalculatorScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const [showingOverlay, setShowingOverlay] = useState(false);

  const handleGoToPvP = useCallback(async () => {
    if (!isOverlaySupported()) return;
    setShowingOverlay(true);
    try {
      const shown = await showOverlay();
      // Minimize the app only after the bubble is actually visible
      if (shown) {
        BackHandler.exitApp();
      }
    } finally {
      setShowingOverlay(false);
    }
  }, []);

  const overlaySupported = isOverlaySupported();

  return (
    <CalculatorProvider>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Ir al PvP button — only on Android with overlay enabled */}
        {overlaySupported && (
          <TouchableOpacity
            style={styles.pvpButton}
            onPress={handleGoToPvP}
            disabled={showingOverlay}
            activeOpacity={0.8}
          >
            <Text style={styles.pvpButtonText}>{UI.overlay.goToPvP}</Text>
            <Text style={styles.pvpButtonDesc}>{UI.overlay.goToPvPDesc}</Text>
          </TouchableOpacity>
        )}

        <CalculatorPanel />
        {/* AdMob banner — pinned to bottom, layout-safe */}
        <BannerAd adUnitID={BANNER_AD_UNIT_ID} />
      </View>
    </CalculatorProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  pvpButton: {
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 2,
    // Brand blue — fixed so it stays visible in both light and dark themes
    // (colors.tint can be near-white in light mode).
    backgroundColor: '#2f95dc',
  },
  pvpButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  pvpButtonDesc: {
    color: '#fff',
    fontSize: 11,
    opacity: 0.85,
  },
});
