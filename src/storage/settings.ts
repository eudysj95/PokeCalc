// PokeCalc — App settings (AsyncStorage-backed)
// Shared between the settings screen and the ads layer so the user's
// "show ads" preference actually gates ad requests.

import { ADS_ENABLED } from '../config/featureFlags';

// ── Types ───────────────────────────────────────────────────────────────────

export interface SettingsState {
  adsEnabled: boolean;
}

export const DEFAULT_SETTINGS: SettingsState = {
  adsEnabled: ADS_ENABLED,
};

const STORAGE_KEY = 'pokecalc-settings';

// ── Load / save ─────────────────────────────────────────────────────────────

/**
 * Load settings from AsyncStorage.
 * Falls back to defaults if storage is unavailable.
 */
export async function loadSettings(): Promise<SettingsState> {
  try {
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const stored = JSON.parse(raw);
      return { ...DEFAULT_SETTINGS, ...stored };
    }
  } catch {
    // AsyncStorage not available — use defaults
  }
  return DEFAULT_SETTINGS;
}

/**
 * Persist settings to AsyncStorage.
 */
export async function saveSettings(settings: SettingsState): Promise<void> {
  try {
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Best-effort save — silently fail if storage unavailable
  }
}
