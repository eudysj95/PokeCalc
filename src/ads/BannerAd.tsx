// PokeCalc — AdMob banner ad wrapper
// Renders a banner ad at the bottom of the calculator screen.
// Gated by ADS_ENABLED, the user's "show ads" preference, and overlay state
// (zero ads during PvP). Uses react-native-google-mobile-ads with a dynamic
// require so a dev client built without native ads degrades to a placeholder.

import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { ADS_ENABLED } from '../config/featureFlags';
import { useIsOverlay } from '../overlay/OverlayContext';
import { loadSettings } from '../storage/settings';
import { initializeAds } from './initializeAds';

// ── AdMob banner sizes ──────────────────────────────────────────────────────

export type BannerSize =
  | 'banner'           // 320x50
  | 'largeBanner'      // 320x90
  | 'mediumRectangle'  // 300x250
  | 'smartBanner'      // Full width, adaptive height (recommended)
  | 'smartBannerLandscape';

// Maps legacy size names to react-native-google-mobile-ads BannerAdSize
// values (string enum — value equals the key name).
const SIZE_MAP: Record<BannerSize, string> = {
  banner: 'BANNER',
  largeBanner: 'LARGE_BANNER',
  mediumRectangle: 'MEDIUM_RECTANGLE',
  smartBanner: 'LARGE_ANCHORED_ADAPTIVE_BANNER',
  smartBannerLandscape: 'LARGE_ANCHORED_ADAPTIVE_BANNER',
};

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
 * the user turned ads off, the overlay is active, the SDK is not ready, or
 * the native module is unavailable, renders an empty View so layout is never
 * broken.
 *
 * Usage:
 * ```tsx
 * <BannerAd adUnitID={BANNER_AD_UNIT_ID} />
 * ```
 */
export default function BannerAd({
  adUnitID,
  size = 'smartBanner',
  style,
}: BannerAdProps) {
  const isOverlay = useIsOverlay();
  const [BannerComponent, setBannerComponent] = useState<
    React.ComponentType<any> | null
  >(null);
  const [userAdsEnabled, setUserAdsEnabled] = useState(ADS_ENABLED);

  // Load SDK (consent + initialize) and the user's ads preference at mount
  useEffect(() => {
    if (!ADS_ENABLED) return;
    if (Platform.OS !== 'android' && Platform.OS !== 'ios') return;

    let mounted = true;

    (async () => {
      const ready = await initializeAds();
      const settings = await loadSettings().catch(() => null);
      if (!mounted) return;
      if (settings) setUserAdsEnabled(settings.adsEnabled);
      if (!ready) return;

      try {
        const gma = require('react-native-google-mobile-ads');
        if (gma.BannerAd) {
          setBannerComponent(() => gma.BannerAd);
        }
      } catch {
        // Native module not in this build — stay on the placeholder
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // Feature flag off → render empty placeholder preserving layout height
  if (!ADS_ENABLED) {
    return <View style={[styles.placeholder, style]} />;
  }

  // User turned ads off in settings
  if (!userAdsEnabled) {
    return <View style={[styles.placeholder, style]} />;
  }

  // Overlay active → no ads, preserve layout
  if (isOverlay) {
    return <View style={[styles.placeholder, style]} />;
  }

  // SDK not ready / library unavailable → empty placeholder
  if (!BannerComponent) {
    return <View style={[styles.placeholder, style]} />;
  }

  // Render the real banner
  return (
    <View style={[styles.container, style]}>
      <BannerComponent
        unitId={adUnitID}
        size={SIZE_MAP[size]}
        // Prevent layout jumps on ad load failure — empty view stays in place
        onAdFailedToLoad={() => {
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
    // 50pt height matches classic banner minimum to prevent layout shift
    height: 50,
    width: '100%',
  },
});
