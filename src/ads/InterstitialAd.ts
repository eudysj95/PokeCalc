// PokeCalc — AdMob interstitial ad with frequency cap
// Shows a full-screen interstitial ad after set saves, throttled by a configurable
// frequency cap. Gated by ADS_ENABLED; gracefully no-ops if expo-ads-admob is unavailable.

import { Platform } from 'react-native';
import { ADS_ENABLED } from '../config/featureFlags';

// ── Constants ───────────────────────────────────────────────────────────────

/** Google-provided test ad unit ID for interstitials (safe to use in any build). */
export const TEST_INTERSTITIAL_AD_UNIT_ID = 'ca-app-pub-3940256099942544/1033173712';

/** Default frequency cap: show interstitial every N set saves. */
const DEFAULT_FREQUENCY_CAP = 3;

// ── AsyncStorage abstraction (dynamic require with fallback) ─────────────────

async function storageGetItem(key: string): Promise<string | null> {
  try {
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
}

async function storageSetItem(key: string, value: string): Promise<void> {
  try {
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    await AsyncStorage.setItem(key, value);
  } catch {
    // Best-effort — silently fail
  }
}

// ── State ───────────────────────────────────────────────────────────────────

const STORAGE_KEY = 'pokecalc-interstitial-state';

interface InterstitialState {
  /** How many sets have been saved since the last interstitial was shown. */
  savesSinceLastAd: number;
  /** Timestamp (ms) of the last interstitial shown, or 0 if never shown. */
  lastShownAt: number;
}

let inMemoryState: InterstitialState = { savesSinceLastAd: 0, lastShownAt: 0 };
let stateLoaded = false;

async function loadState(): Promise<InterstitialState> {
  if (stateLoaded) return inMemoryState;

  try {
    const raw = await storageGetItem(STORAGE_KEY);
    if (raw) {
      inMemoryState = JSON.parse(raw);
    }
  } catch {
    // Use in-memory default
  }
  stateLoaded = true;
  return inMemoryState;
}

async function persistState(state: InterstitialState): Promise<void> {
  inMemoryState = state;
  await storageSetItem(STORAGE_KEY, JSON.stringify(state));
}

// ── AdMob interstitial loader ───────────────────────────────────────────────

let interstitialModule: any = null;
let moduleLoaded = false;

function getAdMobInterstitial(): any | null {
  if (moduleLoaded) return interstitialModule;
  moduleLoaded = true;

  if (!ADS_ENABLED) return null;
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return null;

  try {
    const mod = require('expo-ads-admob');
    if (mod.AdMobInterstitial) {
      interstitialModule = mod.AdMobInterstitial;
    }
  } catch {
    // Library not available
  }

  return interstitialModule;
}

// ── Public API ──────────────────────────────────────────────────────────────

/**
 * Record that a set was saved and show an interstitial ad if the frequency cap
 * has been reached.
 *
 * This should be called after every successful set save. The function is async
 * and non-blocking — errors are silently swallowed so the save flow is never
 * interrupted by ad failures.
 *
 * @param adUnitID - AdMob ad unit ID. Use the test ID in development.
 * @param frequencyCap - Show an interstitial every N saves. Defaults to 3.
 *                       Set to 0 or negative to disable interstitials entirely.
 */
export async function onSetSaved(
  adUnitID: string = TEST_INTERSTITIAL_AD_UNIT_ID,
  frequencyCap: number = DEFAULT_FREQUENCY_CAP,
): Promise<void> {
  // Feature flag off → no-op
  if (!ADS_ENABLED) return;

  // Frequency cap disabled → no-op
  if (frequencyCap <= 0) return;

  // Load current state
  const state = await loadState();

  // Increment save counter
  const next: InterstitialState = {
    savesSinceLastAd: state.savesSinceLastAd + 1,
    lastShownAt: state.lastShownAt,
  };

  // Check if we've hit the frequency cap
  if (next.savesSinceLastAd < frequencyCap) {
    await persistState(next);
    return;
  }

  // Frequency cap reached → try to show interstitial
  const AdMobInterstitial = getAdMobInterstitial();
  if (!AdMobInterstitial) {
    // Library unavailable — reset counter anyway so we don't accumulate
    await persistState({ savesSinceLastAd: 0, lastShownAt: Date.now() });
    return;
  }

  try {
    // Set ad unit ID (required before each request in expo-ads-admob)
    if (typeof AdMobInterstitial.setAdUnitID === 'function') {
      await AdMobInterstitial.setAdUnitID(adUnitID);
    }

    // Request and show
    if (typeof AdMobInterstitial.requestAdAsync === 'function') {
      await AdMobInterstitial.requestAdAsync();
    }
    if (typeof AdMobInterstitial.showAdAsync === 'function') {
      await AdMobInterstitial.showAdAsync();
    }

    // Reset counter after successful show
    await persistState({ savesSinceLastAd: 0, lastShownAt: Date.now() });
  } catch {
    // Ad failed to load or show — reset counter so we don't block future saves
    await persistState({ savesSinceLastAd: 0, lastShownAt: Date.now() });
  }
}

/**
 * Pre-load an interstitial ad so it's ready faster when onSetSaved triggers.
 * Call this on app start or after the first interstitial is shown.
 *
 * @param adUnitID - AdMob ad unit ID.
 */
export async function preloadInterstitial(
  adUnitID: string = TEST_INTERSTITIAL_AD_UNIT_ID,
): Promise<void> {
  if (!ADS_ENABLED) return;

  const AdMobInterstitial = getAdMobInterstitial();
  if (!AdMobInterstitial) return;

  try {
    if (typeof AdMobInterstitial.setAdUnitID === 'function') {
      await AdMobInterstitial.setAdUnitID(adUnitID);
    }
    if (typeof AdMobInterstitial.requestAdAsync === 'function') {
      await AdMobInterstitial.requestAdAsync();
    }
  } catch {
    // Best-effort pre-load — silently ignore
  }
}

/**
 * Get the current frequency cap state (for diagnostics / settings display).
 * Returns the number of saves since the last interstitial was shown.
 */
export async function getSavesSinceLastAd(): Promise<number> {
  const state = await loadState();
  return state.savesSinceLastAd;
}

/**
 * Reset the frequency cap counter. Useful for testing or when the user
 * disables/re-enables ads in settings.
 */
export async function resetFrequencyCap(): Promise<void> {
  await persistState({ savesSinceLastAd: 0, lastShownAt: 0 });
}
