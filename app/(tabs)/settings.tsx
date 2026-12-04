// PokeCalc — Settings screen
// Overlay toggle, export placeholder, ads preference

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  Switch,
  ScrollView,
  StyleSheet,
  Platform,
  TouchableOpacity,
  Alert,
} from 'react-native';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { OVERLAY_ENABLED, ADS_ENABLED } from '@/src/config/featureFlags';
import { useOverlay } from '@/src/overlay/OverlayManager';

// ── Settings state (simple AsyncStorage-backed for now) ────────────────────

interface SettingsState {
  adsEnabled: boolean;
}

const DEFAULT_SETTINGS: SettingsState = {
  adsEnabled: ADS_ENABLED,
};

/**
 * Load settings from AsyncStorage.
 * Falls back to defaults if storage is unavailable.
 */
async function loadSettings(): Promise<SettingsState> {
  try {
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    const raw = await AsyncStorage.getItem('pokecalc-settings');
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
async function saveSettings(settings: SettingsState): Promise<void> {
  try {
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    await AsyncStorage.setItem('pokecalc-settings', JSON.stringify(settings));
  } catch {
    // Best-effort save — silently fail if storage unavailable
  }
}

// ── Settings screen ────────────────────────────────────────────────────────

export default function SettingsScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const [settings, setSettings] = useState<SettingsState>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const overlay = useOverlay();

  // Load settings on mount
  useEffect(() => {
    loadSettings().then((s) => {
      setSettings(s);
      setLoaded(true);
    });
  }, []);

  const updateSetting = async <K extends keyof SettingsState>(
    key: K,
    value: SettingsState[K],
  ) => {
    const next = { ...settings, [key]: value };
    setSettings(next);
    await saveSettings(next);
  };

  const handleOverlayToggle = useCallback(async () => {
    if (overlay.isVisible) {
      overlay.hide();
      return;
    }

    const shown = await overlay.show();
    if (!shown && overlay.isSupported) {
      Alert.alert(
        'Overlay Permission',
        'PokeCalc needs the "Display over other apps" permission to show the floating calculator. Enable it in system settings and try again.',
        [{ text: 'OK' }],
      );
    }
  }, [overlay]);

  const handleExport = () => {
    Alert.alert(
      'Export Sets',
      'Smogon paste export will be available in a future update.',
      [{ text: 'OK' }],
    );
  };

  if (!loaded) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text style={[styles.loadingText, { color: colors.tabIconDefault }]}>Loading...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* ── Overlay section ──────────────────────────────────────────── */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.tint }]}>Overlay</Text>

        {overlay.isSupported ? (
          <View style={[styles.row, { borderBottomColor: colors.tabIconDefault + '30' }]}>
            <View style={styles.rowContent}>
              <Text style={[styles.rowLabel, { color: colors.text }]}>Floating overlay</Text>
              <Text style={[styles.rowDescription, { color: colors.tabIconDefault }]}>
                Show calculator over other apps (requires permission)
              </Text>
            </View>
            <Switch
              value={overlay.isVisible}
              onValueChange={handleOverlayToggle}
              trackColor={{ false: colors.tabIconDefault, true: colors.tint + '80' }}
              thumbColor={overlay.isVisible ? colors.tint : '#f4f3f4'}
            />
          </View>
        ) : (
          <View style={[styles.row, { borderBottomColor: colors.tabIconDefault + '30' }]}>
            <Text style={[styles.rowLabel, { color: colors.tabIconDefault }]}>
              Overlay is Android-only
            </Text>
          </View>
        )}

        {!OVERLAY_ENABLED && Platform.OS === 'android' && (
          <View style={[styles.infoBox, { backgroundColor: colors.tint + '10' }]}>
            <Text style={[styles.infoText, { color: colors.tint }]}>
              Overlay has been disabled by the developer (kill-switch active).
            </Text>
          </View>
        )}

        {overlay.isSupported && !overlay.hasPermission && (
          <View style={[styles.infoBox, { backgroundColor: colors.tint + '10' }]}>
            <Text style={[styles.infoText, { color: colors.tint }]}>
              Overlay permission not granted yet. Toggle the switch to open the system settings.
            </Text>
          </View>
        )}
      </View>

      {/* ── Export section ───────────────────────────────────────────── */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.tint }]}>Export</Text>

        <TouchableOpacity
          style={[styles.row, { borderBottomColor: colors.tabIconDefault + '30' }]}
          onPress={handleExport}
          activeOpacity={0.6}
        >
          <View style={styles.rowContent}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>Export to Smogon paste</Text>
            <Text style={[styles.rowDescription, { color: colors.tabIconDefault }]}>
              Copy your set as Smogon paste text
            </Text>
          </View>
          <Text style={[styles.rowArrow, { color: colors.tabIconDefault }]}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.row, { borderBottomColor: colors.tabIconDefault + '30' }]}
          onPress={() => {
            Alert.alert(
              'Import Smogon paste',
              'Import from Smogon paste will be available in a future update.',
              [{ text: 'OK' }],
            );
          }}
          activeOpacity={0.6}
        >
          <View style={styles.rowContent}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>Import Smogon paste</Text>
            <Text style={[styles.rowDescription, { color: colors.tabIconDefault }]}>
              Paste a Smogon set to populate the calculator
            </Text>
          </View>
          <Text style={[styles.rowArrow, { color: colors.tabIconDefault }]}>›</Text>
        </TouchableOpacity>
      </View>

      {/* ── Ads section ─────────────────────────────────────────────── */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.tint }]}>Ads</Text>

        <View style={[styles.row, { borderBottomColor: colors.tabIconDefault + '30' }]}>
          <View style={styles.rowContent}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>Show ads</Text>
            <Text style={[styles.rowDescription, { color: colors.tabIconDefault }]}>
              Help support development with banner and interstitial ads
            </Text>
          </View>
          <Switch
            value={settings.adsEnabled}
            onValueChange={(v) => updateSetting('adsEnabled', v)}
            trackColor={{ false: colors.tabIconDefault, true: colors.tint + '80' }}
            thumbColor={settings.adsEnabled ? colors.tint : '#f4f3f4'}
          />
        </View>

        {!ADS_ENABLED && (
          <View style={[styles.infoBox, { backgroundColor: colors.tint + '10' }]}>
            <Text style={[styles.infoText, { color: colors.tint }]}>
              Ads are currently disabled for testing.
            </Text>
          </View>
        )}
      </View>

      {/* ── About section ───────────────────────────────────────────── */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.tint }]}>About</Text>
        <View style={[styles.row, { borderBottomColor: colors.tabIconDefault + '30' }]}>
          <View style={styles.rowContent}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>PokeCalc</Text>
            <Text style={[styles.rowDescription, { color: colors.tabIconDefault }]}>
              Damage calculator for PokeMMO — v1.0.0
            </Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingVertical: 16,
  },
  loadingText: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 40,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowContent: {
    flex: 1,
  },
  rowLabel: {
    fontSize: 16,
  },
  rowDescription: {
    fontSize: 13,
    marginTop: 2,
  },
  rowArrow: {
    fontSize: 22,
    marginLeft: 8,
  },
  infoBox: {
    marginHorizontal: 16,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  infoText: {
    fontSize: 13,
  },
});
