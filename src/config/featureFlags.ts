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
 * Set to false for initial Play Store testing (12 testers × 14 days).
 * Disabled: expo-ads-admob is not installed; ads need react-native-google-mobile-ads wiring (P1).
 */
export const ADS_ENABLED = false;
