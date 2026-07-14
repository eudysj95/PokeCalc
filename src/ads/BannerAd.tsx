// PokeCalc — AdMob banner ad wrapper
// Renders a banner ad at the bottom of the calculator screen.
// Gated by ADS_ENABLED feature flag; gracefully no-ops if expo-ads-admob is unavailable.

import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { ADS_ENABLED } from '../config/featureFlags';

// ── AdMob banner sizes ──────────────────────────────────────────────────────

export type BannerSize =
  | 'banner'           // 320x50
  | 'largeBanner'      // 320x90
  | 'mediumRectangle'  // 300x250
  | 'smartBanner'      // Device-dependent (recommended)
  | 'smartBannerLandscape';

// ── Props ───────────────────────────────────────────────────────────────────

export interface BannerAdProps {
  /** AdMob ad unit ID. Use test ID in development. */
  adUnitID: string;
  /** Banner size. Defaults to 'smartBanner'. */
  size?: BannerSize;
  /** Additional styles for the container. */
  style?: object;
}

// ── Test ad unit IDs ────────────────────────────────────────────────────────

/** Google-provided test ad unit ID for banners (safe to use in any build). */
export const TEST_BANNER_AD_UNIT_ID = 'ca-app-pub-3940256099942544/6300978111';

// ── BannerAd component ──────────────────────────────────────────────────────

/**
 * AdMob banner ad wrapper.
 *
 * Renders a banner at the bottom of its container. If ADS_ENABLED is false,
 * the library is unavailable, or the platform is not Android/iOS, renders an
 * empty View so layout is never broken.
 *
 * Usage:
 * ```tsx
 * <BannerAd adUnitID={PROD_BANNER_ID} />
 * ```
 */
export default function BannerAd({
  adUnitID,
  size = 'smartBanner',
  style,
}: BannerAdProps) {
  const [AdMobBanner, setAdMobBanner] = useState<React.ComponentType<any> | null>(null);

  // Dynamically load expo-ads-admob at mount
  useEffect(() => {
    if (!ADS_ENABLED) return;
    if (Platform.OS !== 'android' && Platform.OS !== 'ios') return;

    try {
      const mod = require('expo-ads-admob');
      if (mod.AdMobBanner) {
        setAdMobBanner(() => mod.AdMobBanner);
      }
    } catch {
      // Library not installed or not linked — no-op
    }
  }, []);

  // Feature flag off → render empty placeholder preserving layout height
  if (!ADS_ENABLED) {
    return <View style={[styles.placeholder, style]} />;
  }

  // Non-mobile platform → empty placeholder
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
    return <View style={[styles.placeholder, style]} />;
  }

  // Library not loaded yet or unavailable → empty placeholder
  if (!AdMobBanner) {
    return <View style={[styles.placeholder, style]} />;
  }

  // Render the real banner
  return (
    <View style={[styles.container, style]}>
      <AdMobBanner
        adUnitID={adUnitID}
        bannerSize={size}
        // Prevent layout jumps on ad load
        onDidFailToReceiveAdWithError={() => {
          // Silently handle — the empty banner view won't break layout
        }}
      />
    </View>
  );
}

// ── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    width: '100%',
  },
  placeholder: {
    // 50pt height matches smartBanner minimum to prevent layout shift
    height: 50,
    width: '100%',
  },
});
