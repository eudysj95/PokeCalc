// PokeCalc — AdMob interstitial ad with frequency cap
// Shows a full-screen interstitial ad after set saves, throttled by a
// configurable frequency cap (default: every 3 saves).
// Gated by ADS_ENABLED, the user's ads preference, and overlay state
// (zero ads during PvP). Uses react-native-google-mobile-ads with a dynamic
// require so a dev client built without native ads degrades to a no-op.

import { Platform } from 'react-native';
import { ADS_ENABLED } from '../config/featureFlags';
import { loadSettings } from '../storage/settings';

// ── Constants ───────────────────────────────────────────────────────────────

/** Google-provided test ad unit ID for interstitials (safe to use in any build). */
export const TEST_INTERSTITIAL_AD_UNIT_ID = 'ca-app-pub-3940256099942544/1033173712';

/** Default frequency cap: show interstitial every N set saves. */
export const DEFAULT_FREQUENCY_CAP = 3;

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

// ── AdMob interstitial instance (create → load → show) ─────────────────────

let InterstitialAdClass: any = null;
let AdEventTypeConst: any = null;
let moduleLoaded = false;

let interstitial: any = null;
let loadedUnitId: string | null = null;
let isAdLoaded = false;
let isLoading = false;
let eventUnsubs: Array<() => void> = [];

function getAdMobInterstitial(): any | null {
  if (moduleLoaded) return InterstitialAdClass;
  moduleLoaded = true;

  if (!ADS_ENABLED) return null;
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return null;

  try {
    // Throws when the native module is not compiled into this build.
    const mod = require('react-native-google-mobile-ads');
    if (mod.InterstitialAd && mod.AdEventType) {
      InterstitialAdClass = mod.InterstitialAd;
      AdEventTypeConst = mod.AdEventType;
    }
  } catch {
    // Library not available
  }

  return InterstitialAdClass;
}

function safeLoad(): void {
  if (!interstitial || isLoading || isAdLoaded) return;
  isLoading = true;
  try {
    interstitial.load();
  } catch {
    isLoading = false;
  }
}

/**
 * Get (or lazily create) the interstitial instance for a unit ID, wire its
 * lifecycle listeners, and start loading. Returns null when ads are unusable.
 */
function ensureInterstitial(adUnitID: string): any | null {
  const Cls = getAdMobInterstitial();
  if (!Cls) return null;

  if (interstitial && loadedUnitId === adUnitID) return interstitial;

  // Unit changed → tear down the previous instance
  eventUnsubs.forEach((unsub) => {
    try {
      unsub();
    } catch {
      // Listener already dead
    }
  });
  eventUnsubs = [];

  interstitial = Cls.createForAdRequest(adUnitID);
  loadedUnitId = adUnitID;
  isAdLoaded = false;
  isLoading = false;

  eventUnsubs.push(
    interstitial.addAdEventListener(AdEventTypeConst.LOADED, () => {
      isLoading = false;
      isAdLoaded = true;
    }),
  );
  eventUnsubs.push(
    interstitial.addAdEventListener(AdEventTypeConst.ERROR, () => {
      isLoading = false;
      isAdLoaded = false;
    }),
  );
  eventUnsubs.push(
    interstitial.addAdEventListener(AdEventTypeConst.CLOSED, () => {
      // Keep one ad ready for the next frequency-cap trigger
      isLoading = false;
      isAdLoaded = false;
      safeLoad();
    }),
  );

  safeLoad();
  return interstitial;
}

// ── User preference gate ────────────────────────────────────────────────────

async function adsPreferredByUser(): Promise<boolean> {
  try {
    const settings = await loadSettings();
    return settings.adsEnabled;
  } catch {
    // Storage unavailable → fall back to the build-time flag
    return ADS_ENABLED;
  }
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
 * @param isOverlayActive - If true, ads will not be shown and save counter
 *                          will not increment. Pass true when the overlay
 *                          (floating PvP window) is active.
 */
export async function onSetSaved(
  adUnitID: string = TEST_INTERSTITIAL_AD_UNIT_ID,
  frequencyCap: number = DEFAULT_FREQUENCY_CAP,
  isOverlayActive: boolean = false,
): Promise<void> {
  // Overlay active → no ads, skip save counter
  if (isOverlayActive) return;

  // Feature flag off → no-op
  if (!ADS_ENABLED) return;

  // Frequency cap disabled → no-op
  if (frequencyCap <= 0) return;

  // User turned ads off in settings → no-op
  if (!(await adsPreferredByUser())) return;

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

  // Frequency cap reached → reset first so a failed show never blocks saves
  await persistState({ savesSinceLastAd: 0, lastShownAt: Date.now() });

  const ad = ensureInterstitial(adUnitID);
  if (!ad || !isAdLoaded) {
    // Not ready yet — the background load continues for the next cap
    return;
  }

  try {
    isAdLoaded = false;
    // Not loaded / already showing rejects; a destroyed ad throws — both safe here
    await ad.show().catch(() => {});
    safeLoad();
  } catch {
    // Ad failed to show — counter already reset, save flow unaffected
  }
}

/**
 * Pre-load an interstitial ad so it's ready faster when onSetSaved triggers.
 * Call this after SDK initialization (initializeAds does it automatically).
 *
 * @param adUnitID - AdMob ad unit ID.
 */
export async function preloadInterstitial(
  adUnitID: string = TEST_INTERSTITIAL_AD_UNIT_ID,
): Promise<void> {
  if (!ADS_ENABLED) return;
  if (!(await adsPreferredByUser())) return;

  ensureInterstitial(adUnitID);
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
