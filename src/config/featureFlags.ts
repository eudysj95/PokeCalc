// PokeCalc — Feature flags
// Kill-switches for features that may cause device-specific crashes.
// Toggle these at build time or via settings for progressive rollout.

/**
 * Enables the Android floating overlay (SYSTEM_ALERT_WINDOW).
 * Set to false as a kill-switch if overlay crashes on specific devices.
 * Only effective on Android — iOS/Web always ignore overlay functionality.
 */
export const OVERLAY_ENABLED = true;

/**
 * Enables AdMob ad integration (banner + interstitial).
 * Kill-switch for launch: set to false to strip every ad path at build time.
 * Safe to leave true in JS-only reloads — without the native module
 * (react-native-google-mobile-ads) every ad path degrades to a no-op.
 * Requires a dev/production build that includes the ads native module;
 * Expo Go cannot run ads.
 */
export const ADS_ENABLED = true;
