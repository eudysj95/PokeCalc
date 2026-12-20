// PokeCalc — AdMob SDK initialization
// UMP consent must complete before mobileAds().initialize() (ads may preload
// on init). The whole flow is cached: safe to call from the root layout and
// from the banner — only the first call runs.
//
// Returns true only when the SDK is initialized AND consent allows ad
// requests. Degrades to false when ADS_ENABLED is off, the platform is not
// mobile, the native module is missing (dev client built before ads), or
// consent fails — callers must treat false as "render no ads".

import { NativeModules, Platform } from 'react-native';
import { ADS_ENABLED } from '../config/featureFlags';
import { preloadInterstitial } from './InterstitialAd';

let initPromise: Promise<boolean> | null = null;

async function doInitialize(): Promise<boolean> {
  if (!ADS_ENABLED) return false;
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return false;

  // The JS module calls TurboModuleRegistry.getEnforcing at load time, which
  // throws an UNCAUGHT error (bypasses try/catch) when the native binary was
  // built without the ads module. Check NativeModules first so we never
  // require the JS module when the native side is missing.
  if (!NativeModules.RNGoogleMobileAdsModule) return false;

  try {
    const gma = require('react-native-google-mobile-ads');

    // Consent (UMP) BEFORE initialize — Google requirement for EEA/UK/CH.
    let consentOk = false;
    try {
      const consent = await gma.AdsConsent.gatherConsent();
      consentOk = !!consent?.canRequestAds;
    } catch {
      consentOk = false;
    }

    await gma.default().initialize();

    if (consentOk) {
      // Keep one interstitial warm for the frequency-cap trigger.
      preloadInterstitial().catch(() => {});
      return true;
    }
    return false;
  } catch {
    // Native module unavailable in this build — no ads, no crash.
    return false;
  }
}

/**
 * Initialize the Google Mobile Ads SDK (idempotent).
 *
 * @returns true when ads may be requested (SDK ready + consent granted).
 */
export function initializeAds(): Promise<boolean> {
  if (!initPromise) {
    initPromise = doInitialize();
  }
  return initPromise;
}
